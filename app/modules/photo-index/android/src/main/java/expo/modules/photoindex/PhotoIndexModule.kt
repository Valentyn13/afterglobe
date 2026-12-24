package expo.modules.photoindex

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.SystemClock
import android.provider.MediaStore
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
import java.io.File
import java.time.LocalDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

private class PhotoIndexException(message: String) : CodedException(message)

/** One row from the phone's media list. The location is not in it: Android keeps that inside the file. */
private data class Row(
  val uri: Uri,
  val video: Boolean,
  val takenAt: Long,
  val width: Int,
  val height: Int,
  val seconds: Double,
  val bytes: Long
)

/** The first batch is small, so the first dots appear quickly. */
private const val FIRST_BATCH = 40
private const val BATCH = 200
private const val THREADS = 4
private const val PREVIEW_SIZE = 1600
private const val LARGEST_THUMBNAIL = 512

class PhotoIndexModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val previews get() = File(context.filesDir, "previews")
  /** Small copies of phone photos, so lists open fast. They can always be made again. */
  private val pictures get() = File(context.cacheDir, "pictures")
  private val stoppedScans = ConcurrentHashMap.newKeySet<Int>()

  override fun definition() = ModuleDefinition {
    Name("PhotoIndex")
    Events("onBatch", "onDownload")
    Constant("previewFolder") { Uri.fromFile(previews).toString() }

    Function("hasLocationAccess") { hasLocationAccess() }

    AsyncFunction("scan") Coroutine { scan: Int, from: Double, to: Double ->
      withContext(Dispatchers.IO) { scan(scan, from.toLong(), to.toLong()) }
    }
    Function("stopScan") { scan: Int -> stoppedScans.add(scan) }

    AsyncFunction("changesSince") Coroutine { token: String, knownIds: List<String> ->
      withContext(Dispatchers.IO) { changesSince(token, knownIds) }
    }

    AsyncFunction("find") Coroutine { known: List<Map<String, Any?>> ->
      withContext(Dispatchers.IO) {
        val dates = known.mapNotNull { (it["takenAt"] as? Number)?.toLong() }.distinct()
        // The phone allows only a limited number of values in one question.
        toItems(volumes().flatMap { volume -> dates.chunked(200).flatMap { query(volume, takenOn(it)) } })
      }
    }

    AsyncFunction("picture") Coroutine { id: String, size: Int ->
      withContext(Dispatchers.IO) { runCatching { Uri.fromFile(picture(Uri.parse(id), size)).toString() }.getOrNull() }
    }

    // A video on the phone can be played as it is.
    AsyncFunction("videoFile") { id: String -> id }

    AsyncFunction("savePreview") Coroutine { id: String ->
      withContext(Dispatchers.IO) {
        "${UUID.randomUUID()}.jpg".also { write(open(Uri.parse(id), PREVIEW_SIZE), File(previews, it)) }
      }
    }
    AsyncFunction("deletePreview") { name: String -> File(previews, File(name).name).delete() }

    AsyncFunction("temporarySize") Coroutine { ->
      withContext(Dispatchers.IO) { pictures.walk().filter { it.isFile }.sumOf { it.length() }.toDouble() }
    }
    AsyncFunction("clearTemporary") Coroutine { ->
      withContext(Dispatchers.IO) {
        pictures.deleteRecursively()
        Unit
      }
    }

    AsyncFunction("mapPicture") Coroutine { file: String ->
      withContext(Dispatchers.IO) {
        val from = File(Uri.parse(file).path ?: throw PhotoIndexException("Not a file: $file"))
        val to = File(context.cacheDir, "map/${from.nameWithoutExtension}.png")
        if (!to.exists()) write(drawMapPicture(from), to, Bitmap.CompressFormat.PNG)
        to.path
      }
    }

    AsyncFunction("reduceVideo") Coroutine { id: String -> reduceVideo(Uri.parse(id)) }
  }

  private fun scan(scan: Int, from: Long, to: Long): Map<String, Any?> {
    // Taken before reading, so a photo saved during the scan is reported later, not lost.
    val token = currentToken()
    val rows = volumes().flatMap { query(it, takenBetween(from, to)) }.sortedByDescending { it.takenAt }
    val readLocation = hasLocationAccess()
    val pool = Executors.newFixedThreadPool(THREADS)
    var sent = 0
    try {
      val results = rows.map { row -> pool.submit(Callable { toItem(row, readLocation) }) }
      (listOf(results.take(FIRST_BATCH)) + results.drop(FIRST_BATCH).chunked(BATCH)).forEach { batch ->
        if (scan in stoppedScans) return@forEach
        val items = batch.map { it.get() }
        sent += items.size
        sendEvent("onBatch", mapOf("scan" to scan, "items" to items, "done" to sent, "total" to rows.size))
      }
    } finally {
      pool.shutdownNow()
    }
    return mapOf("token" to token, "sent" to sent, "stopped" to stoppedScans.remove(scan))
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

  /** A condition for the media list, with its values. */
  private data class Where(val sql: String, val values: List<Long>)

  private val taken = MediaStore.MediaColumns.DATE_TAKEN
  private val modified = MediaStore.MediaColumns.DATE_MODIFIED
  // Without a date taken, the date of the file counts. The phone keeps that one in seconds.
  private val noDate = "($taken IS NULL OR $taken <= 0)"

  /** 0 means no limit. */
  private fun takenBetween(from: Long, to: Long): Where {
    val end = if (to > 0) to else Long.MAX_VALUE
    return Where(
      "(($taken > 0 AND $taken >= ? AND $taken < ?) OR ($noDate AND $modified >= ? AND $modified < ?))",
      listOf(from, end, (from + 999) / 1000, if (to > 0) (to + 999) / 1000 else end)
    )
  }

  private fun takenOn(dates: List<Long>): Where {
    val marks = dates.joinToString { "?" }
    return Where("($taken IN ($marks) OR ($noDate AND $modified IN ($marks)))", dates + dates.map { it / 1000 })
  }

  private fun query(volume: String, extra: Where?): List<Row> {
    val type = MediaStore.Files.FileColumns.MEDIA_TYPE
    val types = "$type IN (${MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE}, ${MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO})"
    val projection = arrayOf(
      MediaStore.MediaColumns._ID, type, taken, modified, MediaStore.MediaColumns.RELATIVE_PATH,
      MediaStore.MediaColumns.WIDTH, MediaStore.MediaColumns.HEIGHT, MediaStore.MediaColumns.DURATION, MediaStore.MediaColumns.SIZE
    )
    val images = MediaStore.Images.Media.getContentUri(volume)
    val videos = MediaStore.Video.Media.getContentUri(volume)
    val rows = mutableListOf<Row>()
    val where = if (extra == null) types else "$types AND ${extra.sql}"
    val values = extra?.values?.map { it.toString() }?.toTypedArray()
    context.contentResolver.query(MediaStore.Files.getContentUri(volume), projection, where, values, null)?.use { cursor ->
      while (cursor.moveToNext()) {
        // Android has no screenshot label, so the folder name is the only sign.
        val folder = cursor.getString(4).orEmpty()
        if (folder.contains("screenshot", ignoreCase = true) || folder.contains("screen record", ignoreCase = true)) continue
        val video = cursor.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO
        val date = cursor.getLong(2)
        rows += Row(
          uri = ContentUris.withAppendedId(if (video) videos else images, cursor.getLong(0)),
          video = video,
          takenAt = if (date > 0) date else cursor.getLong(3) * 1000,
          width = cursor.getInt(5),
          height = cursor.getInt(6),
          seconds = cursor.getLong(7) / 1000.0,
          bytes = cursor.getLong(8)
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
    if (!sameLists) return mapOf("rescan" to true, "idsChanged" to true)

    val added = MediaStore.MediaColumns.GENERATION_ADDED
    val changed = MediaStore.MediaColumns.GENERATION_MODIFIED
    fun since(sql: String, times: Int) = volumes.flatMap { volume ->
      val generation = before.getJSONObject(volume).getLong("generation")
      query(volume, Where(sql, List(times) { generation }))
    }
    // Android does not report deletions, so compare with the list from last time.
    val current = volumes.flatMap { query(it, null) }.mapTo(HashSet()) { it.uri.toString() }
    return mapOf(
      "rescan" to false, "token" to next,
      "added" to toItems(since("$added > ?", 1)),
      "updated" to toItems(since("($changed > ? AND $added <= ?)", 2)),
      "deletedIds" to knownIds.filter { it !in current }
    )
  }

  private fun toItems(rows: List<Row>): List<Map<String, Any?>> {
    val readLocation = hasLocationAccess()
    return rows.sortedByDescending { it.takenAt }.map { toItem(it, readLocation) }
  }

  private fun toItem(row: Row, readLocation: Boolean): Map<String, Any?> {
    val result = if (readLocation) runCatching { location(row.uri, row.video) } else null
    val place = result?.getOrNull()
    return buildMap {
      put("id", row.uri.toString())
      put("video", row.video)
      put("unreadable", result?.isFailure == true)
      put("width", row.width)
      put("height", row.height)
      put("seconds", row.seconds)
      put("bytes", row.bytes.toDouble())
      put("takenAt", row.takenAt.toDouble())
      if (place != null) {
        put("lat", place.first)
        put("lng", place.second)
      }
    }
  }

  /** The picture as a file in the cache. The phone may clear the cache at any time. */
  private fun picture(uri: Uri, size: Int): File {
    // The date is part of the name, so an edited photo gets a new picture.
    val changed = context.contentResolver.query(uri, arrayOf(modified), null, null, null)?.use { if (it.moveToFirst()) it.getLong(0) else 0 }
    val name = UUID.nameUUIDFromBytes("$uri $changed $size".toByteArray())
    val file = File(pictures, "$name.jpg")
    if (!file.exists()) write(open(uri, size), file)
    return file
  }

  /** Opens a photo, or a frame of a video, with the long side near `size`. It never makes a picture larger. */
  private fun open(uri: Uri, size: Int): Bitmap {
    // The phone has small pictures ready, which is much faster than opening the original.
    if (size <= LARGEST_THUMBNAIL) return context.contentResolver.loadThumbnail(uri, Size(size, size), null)
    if (context.contentResolver.getType(uri)?.startsWith("video") == true) {
      return retrieve(uri) { video ->
        val frame = video.getFrameAtTime(0) ?: throw PhotoIndexException("The video has no picture")
        val scale = size.toDouble() / maxOf(frame.width, frame.height)
        if (scale >= 1) frame else Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt(), (frame.height * scale).toInt(), true)
      }
    }
    return ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
      val scale = size.toDouble() / maxOf(info.size.width, info.size.height)
      if (scale < 1) decoder.setTargetSize((info.size.width * scale).toInt(), (info.size.height * scale).toInt())
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }
  }

  /** A square with round corners and an amber edge, 61 points wide, three pixels for each point. The iPhone version draws the same. */
  private fun drawMapPicture(file: File): Bitmap {
    // The example photos are inside the app. In a release build they have only a name.
    val inApp = if (file.isAbsolute) 0 else context.resources.getIdentifier(file.path, "drawable", context.packageName)
    val source = if (inApp != 0) ImageDecoder.createSource(context.resources, inApp) else ImageDecoder.createSource(file)
    val photo = ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
      val scale = 176.0 / minOf(info.size.width, info.size.height)
      if (scale < 1) decoder.setTargetSize((info.size.width * scale).toInt(), (info.size.height * scale).toInt())
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }
    val picture = Bitmap.createBitmap(183, 183, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(picture)
    canvas.scale(3f, 3f)
    val edge = RectF(1.25f, 1.25f, 59.75f, 59.75f)
    val scale = 58.5f / minOf(photo.width, photo.height)
    // A shader has smooth corners. A clipped canvas does not.
    val shader = BitmapShader(photo, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    shader.setLocalMatrix(Matrix().apply {
      setScale(scale, scale)
      postTranslate((61 - photo.width * scale) / 2, (61 - photo.height * scale) / 2)
    })
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    paint.shader = shader
    canvas.drawRoundRect(edge, 13.25f, 13.25f, paint)
    paint.shader = null
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = 2.5f
    paint.color = Color.rgb(255, 181, 71)
    canvas.drawRoundRect(edge, 13.25f, 13.25f, paint)
    return picture
  }

  /** Writes to another name first, so nobody can open a file that is only half written. */
  private fun write(image: Bitmap, file: File, format: Bitmap.CompressFormat = Bitmap.CompressFormat.JPEG) {
    file.parentFile?.mkdirs()
    val unfinished = File(file.path + UUID.randomUUID())
    try {
      unfinished.outputStream().use {
        // When the phone is full, this returns false and throws nothing.
        if (!image.compress(format, 82, it)) throw PhotoIndexException("The picture could not be saved")
        // A preview can become the only copy, so it must really be on the disk.
        if (file.parentFile == previews) it.fd.sync()
      }
      if (!unfinished.renameTo(file)) throw PhotoIndexException("The picture could not be saved")
    } finally {
      unfinished.delete()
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
