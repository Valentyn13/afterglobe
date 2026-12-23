import AVFoundation
import ExpoModulesCore
import Photos
import UIKit

private struct PhotoIndexError: LocalizedError {
  let message: String
  var errorDescription: String? { message }
}

public class PhotoIndexModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhotoIndex")
    Events("onBatch")

    // iOS gives apps with photo access the location too. Android needs a separate permission.
    Function("hasLocationAccess") { true }

    AsyncFunction("scan") { (batchSize: Int, _: Int, since: Double) -> [String: Any] in
      let start = CFAbsoluteTimeGetCurrent()
      // Taken before reading, so a photo saved during the scan is reported later, not lost.
      let token = try Self.encode(PHPhotoLibrary.shared().currentChangeToken)
      let options = Self.newestFirst()
      if since > 0 {
        options.predicate = NSPredicate(format: "creationDate >= %@", Date(timeIntervalSince1970: since / 1000) as NSDate)
      }
      let assets = PHAsset.fetchAssets(with: options)
      let queryMs = Self.ms(since: start)
      var batch: [[String: Any]] = []
      var firstBatchMs: Int?

      assets.enumerateObjects { asset, index, _ in
        batch.append(Self.item(asset))
        if batch.count == batchSize || index == assets.count - 1 {
          self.sendEvent("onBatch", ["items": batch, "total": assets.count])
          if firstBatchMs == nil { firstBatchMs = Self.ms(since: start) }
          batch = []
        }
      }
      return [
        "token": token, "total": assets.count, "queryMs": queryMs,
        "firstBatchMs": firstBatchMs ?? 0, "totalMs": Self.ms(since: start)
      ]
    }

    AsyncFunction("changesSince") { (token: String, _: [String]) -> [String: Any] in
      guard let data = Data(base64Encoded: token),
        let since = try NSKeyedUnarchiver.unarchivedObject(ofClass: PHPersistentChangeToken.self, from: data)
      else { return ["rescan": true] }

      let library = PHPhotoLibrary.shared()
      let next = try Self.encode(library.currentChangeToken)
      var added = Set<String>(), updated = Set<String>(), deleted = Set<String>()
      do {
        for change in try library.fetchPersistentChanges(since: since) {
          let details = try change.changeDetails(for: .asset)
          added.formUnion(details.insertedLocalIdentifiers)
          updated.formUnion(details.updatedLocalIdentifiers)
          deleted.formUnion(details.deletedLocalIdentifiers)
        }
      } catch let error as PHPhotosError where error.code == .persistentChangeTokenExpired || error.code == .persistentChangeDetailsUnavailable {
        return ["rescan": true]
      }
      added.subtract(deleted)
      updated.subtract(added)
      updated.subtract(deleted)

      var items: [[String: Any]] = []
      PHAsset.fetchAssets(withLocalIdentifiers: Array(added), options: Self.newestFirst())
        .enumerateObjects { asset, _, _ in items.append(Self.item(asset)) }
      return ["rescan": false, "token": next, "added": items, "updated": updated.count, "deletedIds": Array(deleted)]
    }

    AsyncFunction("thumbnail") { (id: String) -> String? in
      guard let asset = Self.asset(id) else { return nil }
      let options = PHImageRequestOptions()
      options.isSynchronous = true
      options.deliveryMode = .highQualityFormat
      options.resizeMode = .fast
      options.isNetworkAccessAllowed = false
      var uri: String?
      PHImageManager.default().requestImage(
        for: asset, targetSize: CGSize(width: 180, height: 180), contentMode: .aspectFill, options: options
      ) { image, _ in
        if let data = image?.jpegData(compressionQuality: 0.7) {
          uri = "data:image/jpeg;base64," + data.base64EncodedString()
        }
      }
      return uri
    }

    // Asks for originals with downloads turned off, to find photos that are only in iCloud.
    AsyncFunction("checkCloud") { (sampleSize: Int) -> [String: Any]? in
      let assets = PHAsset.fetchAssets(with: .image, options: Self.newestFirst())
      let step = max(1, assets.count / max(1, sampleSize))
      let options = PHImageRequestOptions()
      options.isSynchronous = true
      options.isNetworkAccessAllowed = false
      var checked = 0, inCloud = 0, inCloudWithLocation = 0
      for index in stride(from: 0, to: assets.count, by: step) where checked < sampleSize {
        let asset = assets.object(at: index)
        checked += 1
        PHImageManager.default().requestImageDataAndOrientation(for: asset, options: options) { _, _, _, info in
          if (info?[PHImageResultIsInCloudKey] as? NSNumber)?.boolValue == true {
            inCloud += 1
            if asset.location != nil { inCloudWithLocation += 1 }
          }
        }
      }
      return ["checked": checked, "inCloud": inCloud, "inCloudWithLocation": inCloudWithLocation]
    }

    AsyncFunction("findLargeVideo") { () -> [String: Any]? in
      var found: PHAsset?
      PHAsset.fetchAssets(with: .video, options: Self.newestFirst()).enumerateObjects { asset, _, stop in
        if min(asset.pixelWidth, asset.pixelHeight) > 1080 && asset.duration <= 60 {
          found = asset
          stop.pointee = true
        }
      }
      return found.map(Self.item)
    }

    AsyncFunction("reduceVideo") { (id: String) async throws -> [String: Any] in
      guard let asset = Self.asset(id) else { throw PhotoIndexError(message: "Video not found") }
      let loadStart = CFAbsoluteTimeGetCurrent()
      let source = try await Self.loadVideo(asset)
      let loadMs = Self.ms(since: loadStart)

      let output = FileManager.default.temporaryDirectory.appendingPathComponent("reduced-\(UUID().uuidString).mp4")
      defer { try? FileManager.default.removeItem(at: output) }
      guard let session = AVAssetExportSession(asset: source, presetName: AVAssetExportPreset1920x1080) else {
        throw PhotoIndexError(message: "This video cannot be reduced")
      }
      session.outputURL = output
      session.outputFileType = .mp4
      let start = CFAbsoluteTimeGetCurrent()
      await session.export()
      guard session.status == .completed else {
        throw session.error ?? PhotoIndexError(message: "Reducing the video failed")
      }
      return [
        "loadMs": loadMs, "reduceMs": Self.ms(since: start), "seconds": asset.duration,
        "before": try await Self.describe(source), "after": try await Self.describe(AVURLAsset(url: output))
      ]
    }

    AsyncFunction("saveState") { (json: String) in
      try json.write(to: Self.stateFile(), atomically: true, encoding: .utf8)
    }
    AsyncFunction("loadState") { () -> String? in
      try? String(contentsOf: Self.stateFile(), encoding: .utf8)
    }
  }

  private static func newestFirst() -> PHFetchOptions {
    let options = PHFetchOptions()
    options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
    return options
  }

  private static func asset(_ id: String) -> PHAsset? {
    PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject
  }

  private static func item(_ asset: PHAsset) -> [String: Any] {
    var item: [String: Any] = [
      "id": asset.localIdentifier,
      "video": asset.mediaType == .video,
      "screenshot": asset.mediaSubtypes.contains(.photoScreenshot) || asset.mediaSubtypes.contains(.videoScreenRecording),
      "width": asset.pixelWidth, "height": asset.pixelHeight, "seconds": asset.duration
    ]
    if let date = asset.creationDate { item["takenAt"] = date.timeIntervalSince1970 * 1000 }
    if let place = asset.location?.coordinate, CLLocationCoordinate2DIsValid(place),
      place.latitude != 0 || place.longitude != 0 {
      item["lat"] = place.latitude
      item["lng"] = place.longitude
    }
    return item
  }

  private static func loadVideo(_ asset: PHAsset) async throws -> AVAsset {
    let options = PHVideoRequestOptions()
    options.isNetworkAccessAllowed = true
    options.version = .current
    options.deliveryMode = .highQualityFormat
    return try await withCheckedThrowingContinuation { continuation in
      PHImageManager.default().requestAVAsset(forVideo: asset, options: options) { video, _, info in
        if let video {
          continuation.resume(returning: video)
        } else {
          continuation.resume(throwing: info?[PHImageErrorKey] as? Error ?? PhotoIndexError(message: "The video could not be opened"))
        }
      }
    }
  }

  private static func describe(_ asset: AVAsset) async throws -> [String: Any] {
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw PhotoIndexError(message: "No video track")
    }
    let (size, transform) = try await track.load(.naturalSize, .preferredTransform)
    let shown = size.applying(transform)
    var hasLocation = false
    for format in try await asset.load(.availableMetadataFormats) {
      for entry in try await asset.loadMetadata(for: format) {
        let name = entry.identifier?.rawValue.lowercased() ?? ""
        if name.contains("location") || name.contains("loci") || name.contains("xyz") { hasLocation = true }
      }
    }
    var result: [String: Any] = [
      "width": Int(abs(shown.width)), "height": Int(abs(shown.height)),
      "sound": try await !asset.loadTracks(withMediaType: .audio).isEmpty,
      "location": hasLocation,
      "hdr": try await !asset.loadTracks(withMediaCharacteristic: .containsHDRVideo).isEmpty
    ]
    if let date = try await asset.load(.creationDate)?.load(.dateValue) {
      result["takenAt"] = date.timeIntervalSince1970 * 1000
    }
    if let url = (asset as? AVURLAsset)?.url,
      let bytes = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize { result["bytes"] = bytes }
    return result
  }

  private static func encode(_ token: PHPersistentChangeToken) throws -> String {
    try NSKeyedArchiver.archivedData(withRootObject: token, requiringSecureCoding: true).base64EncodedString()
  }

  private static func stateFile() throws -> URL {
    try FileManager.default
      .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("photo-index.json")
  }

  private static func ms(since start: CFAbsoluteTime) -> Int {
    Int((CFAbsoluteTimeGetCurrent() - start) * 1000)
  }
}
