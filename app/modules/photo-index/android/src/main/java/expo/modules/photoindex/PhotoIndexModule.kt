package expo.modules.photoindex

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.SystemClock
import android.provider.MediaStore
import android.util.Base64
import android.util.Size
import androidx.annotation.OptIn
import androidx.core.content.ContextCompat
import androidx.exifinterface.media.ExifInterface
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.LocalDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

private class PhotoIndexException(message: String) : CodedException(message)

/** One row from the phone's media list. The location is not in it: Android keeps that inside the file. */
private data class Row(
  val uri: Uri,
  val video: Boolean,
  val takenAt: Long,
  val folder: String,
  val screenshot: Boolean,
  val width: Int,
  val height: Int,
  val seconds: Double
)

class PhotoIndexModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val stateFile get() = File(context.filesDir, "photo-index.json")

  override fun definition() = ModuleDefinition {
    Name("PhotoIndex")
    Events("onBatch")

    Function("hasLocationAccess") { hasLocationAccess() }

    AsyncFunction("scan") Coroutine { batchSize: Int, threads: Int, since: Double ->
      withContext(Dispatchers.IO) {
        val start = SystemClock.elapsedRealtime()
        // Taken before reading, so a photo saved during the scan is reported later, not lost.
        val token = currentToken()
        val rows = volumes().flatMap { query(it, null, null) }.filter { it.takenAt >= since }.sortedByDescending { it.takenAt }
        val queryMs = SystemClock.elapsedRealtime() - start
        var firstBatchMs = 0L
        val readLocation = hasLocationAccess()
        val pool = Executors.newFixedThreadPool(threads.coerceIn(1, 8))
        try {
          val results = rows.map { row -> pool.submit(Callable { toItem(row, readLocation) }) }
          results.chunked(batchSize.coerceAtLeast(1)).forEachIndexed { index, chunk ->
            sendEvent("onBatch", mapOf("items" to chunk.map { it.get() }, "total" to rows.size))
            if (index == 0) firstBatchMs = SystemClock.elapsedRealtime() - start
          }
        } finally {
          pool.shutdownNow()
        }
        mapOf(
          "token" to token, "total" to rows.size, "queryMs" to queryMs,
          "firstBatchMs" to firstBatchMs, "totalMs" to SystemClock.elapsedRealtime() - start
        )
      }
    }

    AsyncFunction("changesSince") Coroutine { token: String, knownIds: List<String> ->
      withContext(Dispatchers.IO) { changesSince(token, knownIds) }
    }

    AsyncFunction("thumbnail") Coroutine { id: String ->
      withContext(Dispatchers.IO) {
        try {
          val image = context.contentResolver.loadThumbnail(Uri.parse(id), Size(180, 180), null)
          val bytes = ByteArrayOutputStream().also { image.compress(Bitmap.CompressFormat.JPEG, 70, it) }.toByteArray()
          "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
        } catch (error: Exception) {
          null
        }
      }
    }

    // Android apps only see what is on the phone, so there is nothing to check here.
    AsyncFunction("checkCloud") { _: Int -> null as Map<String, Any?>? }

    AsyncFunction("findLargeVideo") Coroutine { ->
      withContext(Dispatchers.IO) {
        volumes().flatMap { query(it, null, null) }
          .filter { it.video && minOf(it.width, it.height) > 1080 && it.seconds <= 60 }
          .maxByOrNull { it.takenAt }
          ?.let { toItem(it, hasLocationAccess()) }
      }
    }

    AsyncFunction("reduceVideo") Coroutine { id: String -> reduceVideo(Uri.parse(id)) }

    AsyncFunction("saveState") { json: String -> stateFile.writeText(json) }
    AsyncFunction("loadState") { -> if (stateFile.exists()) stateFile.readText() else null }
  }

  private fun hasLocationAccess() =
    ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_MEDIA_LOCATION) == PackageManager.PERMISSION_GRANTED

  private fun volumes() = MediaStore.getExternalVolumeNames(context).sorted()

  /** Each storage volume, such as the phone or an SD card, counts its changes separately. */
  private fun currentToken() = JSONObject().apply {
    volumes().forEach { volume ->
      put(
        volume,
        JSONObject()
          .put("version", MediaStore.getVersion(context, volume))
          .put("generation", MediaStore.getGeneration(context, volume))
      )
    }
  }.toString()

  private fun query(volume: String, extraWhere: String?, args: Array<String>?): List<Row> {
    val columns = MediaStore.Files.FileColumns.MEDIA_TYPE
    val types = "$columns IN (${MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE}, ${MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO})"
    val where = if (extraWhere == null) types else "$types AND $extraWhere"
    val projection = arrayOf(
      MediaStore.MediaColumns._ID, columns, MediaStore.MediaColumns.DATE_TAKEN, MediaStore.MediaColumns.DATE_MODIFIED,
      MediaStore.MediaColumns.RELATIVE_PATH, MediaStore.MediaColumns.WIDTH, MediaStore.MediaColumns.HEIGHT, MediaStore.MediaColumns.DURATION
    )
    val images = MediaStore.Images.Media.getContentUri(volume)
    val videos = MediaStore.Video.Media.getContentUri(volume)
    val rows = mutableListOf<Row>()
    context.contentResolver.query(MediaStore.Files.getContentUri(volume), projection, where, args, null)?.use { cursor ->
      while (cursor.moveToNext()) {
        val video = cursor.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO
        val taken = cursor.getLong(2)
        val folder = cursor.getString(4).orEmpty()
        rows += Row(
          uri = ContentUris.withAppendedId(if (video) videos else images, cursor.getLong(0)),
          video = video,
          takenAt = if (taken > 0) taken else cursor.getLong(3) * 1000,
          // Android has no screenshot label, so the folder name is the only sign.
          screenshot = folder.contains("screenshot", ignoreCase = true) || folder.contains("screen record", ignoreCase = true),
          folder = folder,
          width = cursor.getInt(5),
          height = cursor.getInt(6),
          seconds = cursor.getLong(7) / 1000.0
        )
      }
    }
    return rows
  }

  private fun changesSince(token: String, knownIds: List<String>): Map<String, Any?> {
    val before = JSONObject(token)
    val next = currentToken()
    val volumes = volumes()
    val sameLists = before.keys().asSequence().toSet() == volumes.toSet() &&
      volumes.all { before.getJSONObject(it).getString("version") == MediaStore.getVersion(context, it) }
    if (!sameLists) return mapOf("rescan" to true)

    val readLocation = hasLocationAccess()
    val added = volumes.flatMap { volume ->
      query(volume, "${MediaStore.MediaColumns.GENERATION_ADDED} > ?", arrayOf(before.getJSONObject(volume).getLong("generation").toString()))
    }
    val updated = volumes.sumOf { volume ->
      val generation = before.getJSONObject(volume).getLong("generation").toString()
      query(
        volume,
        "${MediaStore.MediaColumns.GENERATION_MODIFIED} > ? AND ${MediaStore.MediaColumns.GENERATION_ADDED} <= ?",
        arrayOf(generation, generation)
      ).size
    }
    // Android does not report deletions, so compare with the list from last time.
    val current = volumes.flatMap { query(it, null, null) }.mapTo(HashSet()) { it.uri.toString() }
    return mapOf(
      "rescan" to false, "token" to next,
      "added" to added.sortedByDescending { it.takenAt }.map { toItem(it, readLocation) },
      "updated" to updated, "deletedIds" to knownIds.filter { it !in current }
    )
  }

  private fun toItem(row: Row, readLocation: Boolean): Map<String, Any?> {
    val result = if (readLocation) runCatching { location(row.uri, row.video) } else null
    val place = result?.getOrNull()
    return buildMap {
      put("id", row.uri.toString())
      put("video", row.video)
      put("screenshot", row.screenshot)
      put("folder", row.folder)
      put("unreadable", result?.isFailure == true)
      put("width", row.width)
      put("height", row.height)
      put("seconds", row.seconds)
      put("takenAt", row.takenAt.toDouble())
      if (place != null) {
        put("lat", place.first)
        put("lng", place.second)
      }
    }
  }

  /** Returns null when the file has no location, and throws when the file cannot be read. */
  private fun location(uri: Uri, video: Boolean): Pair<Double, Double>? {
    val place = if (video) {
      retrieve(uri) { parseIso6709(it.extractMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION)) }
    } else {
      context.contentResolver.openFileDescriptor(uri, "r")?.use { file ->
        ExifInterface(file.fileDescriptor).latLong?.let { it[0] to it[1] }
      }
    }
    // Android can return 0, 0 when the location is hidden or empty.
    return place?.takeIf { (lat, lng) -> (lat != 0.0 || lng != 0.0) && lat in -90.0..90.0 && lng in -180.0..180.0 }
  }

  private fun <T> retrieve(uri: Uri, read: (MediaMetadataRetriever) -> T): T {
    val retriever = MediaMetadataRetriever()
    try {
      retriever.setDataSource(context, uri)
      return read(retriever)
    } finally {
      retriever.release()
    }
  }

  /** Reads "+38.7223-009.1393/". The signs matter: without them, places move to the wrong side of the world. */
  private fun parseIso6709(value: String?): Pair<Double, Double>? {
    val match = Regex("""^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)""").find(value ?: return null) ?: return null
    return match.groupValues[1].toDouble() to match.groupValues[2].toDouble()
  }

  /** Reads "20250601T101500.000Z". An empty date comes back as 1904, the start of the MP4 calendar. */
  private fun parseDate(value: String?): Double? = try {
    LocalDateTime.parse(value.orEmpty().substringBefore('.').removeSuffix("Z"), DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss"))
      .takeIf { it.year > 1904 }?.toInstant(ZoneOffset.UTC)?.toEpochMilli()?.toDouble()
  } catch (error: DateTimeParseException) {
    null
  }

  @OptIn(UnstableApi::class)
  private suspend fun reduceVideo(uri: Uri): Map<String, Any?> {
    val before = withContext(Dispatchers.IO) { describe(uri) }
    val output = File(context.cacheDir, "reduced-${System.nanoTime()}.mp4")
    try {
      val start = SystemClock.elapsedRealtime()
      withContext(Dispatchers.Main) {
        suspendCancellableCoroutine { continuation ->
          val transformer = Transformer.Builder(context)
            .setVideoMimeType(MimeTypes.VIDEO_H264)
            .addListener(object : Transformer.Listener {
              override fun onCompleted(composition: Composition, exportResult: ExportResult) = continuation.resume(Unit)
              override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) =
                continuation.resumeWithException(PhotoIndexException("Reducing the video failed: ${exportException.errorCodeName}"))
            })
            .build()
          continuation.invokeOnCancellation { transformer.cancel() }
          val item = EditedMediaItem.Builder(MediaItem.fromUri(uri))
            .setEffects(Effects(emptyList(), listOf(Presentation.createForShortSide(1080))))
            .build()
          transformer.start(item, output.absolutePath)
        }
      }
      val reduceMs = SystemClock.elapsedRealtime() - start
      return withContext(Dispatchers.IO) {
        mapOf(
          "loadMs" to 0, "reduceMs" to reduceMs, "seconds" to before["seconds"],
          "before" to before, "after" to describe(Uri.fromFile(output))
        )
      }
    } finally {
      output.delete()
    }
  }

  private fun describe(uri: Uri): Map<String, Any?> = retrieve(uri) { video ->
    fun number(key: Int) = video.extractMetadata(key)?.toIntOrNull() ?: 0
    val sideways = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) % 180 != 0
    val width = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
    val height = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
    val transfer = number(MediaMetadataRetriever.METADATA_KEY_COLOR_TRANSFER)
    mapOf(
      "width" to if (sideways) height else width,
      "height" to if (sideways) width else height,
      "sound" to (video.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == "yes"),
      "location" to (parseIso6709(video.extractMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION)) != null),
      "takenAt" to parseDate(video.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DATE)),
      "hdr" to (transfer == MediaFormat.COLOR_TRANSFER_HLG || transfer == MediaFormat.COLOR_TRANSFER_ST2084),
      "seconds" to number(MediaMetadataRetriever.METADATA_KEY_DURATION) / 1000.0,
      "bytes" to context.contentResolver.openFileDescriptor(uri, "r")?.use { it.statSize.toDouble() }
    )
  }
}
