import AVFoundation
import ExpoModulesCore
import ImageIO
import Photos
import PhotosUI
import UIKit

private struct PhotoIndexError: LocalizedError {
  let message: String
  var errorDescription: String? { message }
}

/// The first batch is small, so the first dots appear quickly.
private let firstBatch = 40
private let batchSize = 200
private let previewSize = 1600
private let largestThumbnail = 512

public class PhotoIndexModule: Module {
  private let lock = NSLock()
  private var stoppedScans = Set<Int>()
  /// The app may read a video of the photo library only while this object exists.
  private var openVideo: AVURLAsset?

  public func definition() -> ModuleDefinition {
    Name("PhotoIndex")
    Events("onBatch", "onDownload")
    Constant("previewFolder") { Self.previews.absoluteString }

    // iOS gives apps with photo access the location too. Android needs a separate permission.
    Function("hasLocationAccess") { true }

    AsyncFunction("scan") { (scan: Int, from: Double, to: Double) async throws -> [String: Any] in
      try self.scan(scan, from: from, to: to)
    }
    Function("stopScan") { (scan: Int) in
      self.lock.withLock { _ = self.stoppedScans.insert(scan) }
    }

    AsyncFunction("changesSince") { (token: String, _: [String]) async throws -> [String: Any] in
      guard let data = Data(base64Encoded: token),
        let since = try? NSKeyedUnarchiver.unarchivedObject(ofClass: PHPersistentChangeToken.self, from: data)
      else { return ["rescan": true, "idsChanged": false] }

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
        return ["rescan": true, "idsChanged": false]
      }
      updated.subtract(added)
      // A photo can come back after it was deleted, so ask the library what is there now.
      let addedItems = Self.items(added), updatedItems = Self.items(updated)
      let present = Set((addedItems + updatedItems).compactMap { $0["id"] as? String })
      return [
        "rescan": false, "token": next, "added": addedItems, "updated": updatedItems,
        "deletedIds": Array(deleted.subtracting(present))
      ]
    }

    // Ids on iOS do not change, so there is no need to search by date.
    AsyncFunction("find") { (known: [[String: Any]]) async -> [[String: Any]] in
      Self.items(Set(known.compactMap { $0["id"] as? String }))
    }

    AsyncFunction("picture") { (id: String, size: Int) async -> String? in
      guard let asset = Self.asset(id) else { return nil }
      // The date is part of the name, so an edited photo gets a new picture.
      let changed = Int(asset.modificationDate?.timeIntervalSince1970 ?? 0)
      let name = id.replacingOccurrences(of: "/", with: "_") + "-\(changed)-\(size).jpg"
      let file = Self.pictures.appendingPathComponent(name)
      if !FileManager.default.fileExists(atPath: file.path) {
        do { try Self.write(await self.open(asset, size: size), to: file) } catch { return nil }
      }
      return file.absoluteString
    }

    AsyncFunction("videoFile") { (id: String) async throws -> String in
      guard let asset = Self.asset(id) else { throw PhotoIndexError(message: "Video not found") }
      let video = try await self.loadVideo(asset)
      if let file = video as? AVURLAsset {
        self.lock.withLock { self.openVideo = file }
        return file.url.absoluteString
      }
      // Slow motion has no file of its own, so make one.
      let file = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).mov")
      guard let session = AVAssetExportSession(asset: video, presetName: AVAssetExportPresetHighestQuality) else {
        throw PhotoIndexError(message: "This video cannot be played")
      }
      session.outputURL = file
      session.outputFileType = .mov
      await session.export()
      guard session.status == .completed else { throw session.error ?? PhotoIndexError(message: "This video cannot be played") }
      return file.absoluteString
    }

    AsyncFunction("savePreview") { (id: String) async throws -> String in
      guard let asset = Self.asset(id) else { throw PhotoIndexError(message: "Photo not found") }
      let name = "\(UUID().uuidString).jpg"
      try Self.write(await self.open(asset, size: previewSize), to: Self.previews.appendingPathComponent(name))
      return name
    }
    AsyncFunction("deletePreview") { (name: String) async in
      try? FileManager.default.removeItem(at: Self.previews.appendingPathComponent((name as NSString).lastPathComponent))
    }

    AsyncFunction("temporarySize") { () async -> Double in
      Self.temporaryFiles().reduce(0) { $0 + Double((try? $1.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0) }
    }
    AsyncFunction("clearTemporary") { () async in
      for file in Self.temporaryFiles() { try? FileManager.default.removeItem(at: file) }
    }

    AsyncFunction("mapPicture") { (file: String) async throws -> String in
      guard let from = URL(string: file) else { throw PhotoIndexError(message: "Not a file: \(file)") }
      let name = from.deletingPathExtension().lastPathComponent
      let to = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("map/\(name).png")
      if !FileManager.default.fileExists(atPath: to.path) { try Self.drawMapPicture(from, to: to) }
      return to.path
    }

    // Returns after the user has closed the list. Expo's own function returns when it opens.
    AsyncFunction("chooseMorePhotos") { (promise: Promise) in
      guard let screen = self.appContext?.utilities?.currentViewController() else { return promise.resolve(nil) }
      PHPhotoLibrary.shared().presentLimitedLibraryPicker(from: screen) { _ in promise.resolve(nil) }
    }.runOnQueue(.main)

    AsyncFunction("reduceVideo") { (id: String) async throws -> [String: Any] in
      guard let asset = Self.asset(id) else { throw PhotoIndexError(message: "Video not found") }
      let loadStart = CFAbsoluteTimeGetCurrent()
      let source = try await self.loadVideo(asset)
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
  }

  private func scan(_ scan: Int, from: Double, to: Double) throws -> [String: Any] {
    // Taken before reading, so a photo saved during the scan is reported later, not lost.
    let token = try Self.encode(PHPhotoLibrary.shared().currentChangeToken)
    let options = Self.newestFirst()
    var limits: [NSPredicate] = []
    if from > 0 { limits.append(NSPredicate(format: "creationDate >= %@", Date(timeIntervalSince1970: from / 1000) as NSDate)) }
    if to > 0 { limits.append(NSPredicate(format: "creationDate < %@", Date(timeIntervalSince1970: to / 1000) as NSDate)) }
    if !limits.isEmpty { options.predicate = NSCompoundPredicate(andPredicateWithSubpredicates: limits) }
    let assets = PHAsset.fetchAssets(with: options)
    var batch: [[String: Any]] = []
    var waiting = 0, sent = 0, stopped = false

    assets.enumerateObjects { asset, index, stop in
      waiting += 1
      if let item = Self.item(asset) { batch.append(item) }
      guard waiting == (index < firstBatch ? firstBatch : batchSize) || index == assets.count - 1 else { return }
      if self.lock.withLock({ self.stoppedScans.contains(scan) }) {
        stopped = true
        stop.pointee = true
        return
      }
      sent += batch.count
      self.sendEvent("onBatch", ["scan": scan, "items": batch, "done": index + 1, "total": assets.count])
      batch = []
      waiting = 0
    }
    self.lock.withLock { _ = self.stoppedScans.remove(scan) }
    return ["token": token, "sent": sent, "stopped": stopped]
  }

  private static func newestFirst() -> PHFetchOptions {
    let options = PHFetchOptions()
    options.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
    return options
  }

  private static func asset(_ id: String) -> PHAsset? {
    PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject
  }

  private static func items(_ ids: Set<String>) -> [[String: Any]] {
    guard !ids.isEmpty else { return [] }
    var items: [[String: Any]] = []
    PHAsset.fetchAssets(withLocalIdentifiers: Array(ids), options: newestFirst()).enumerateObjects { asset, _, _ in
      if let item = item(asset) { items.append(item) }
    }
    return items
  }

  /// Nil for screenshots, screen recordings and sound files.
  private static func item(_ asset: PHAsset) -> [String: Any]? {
    guard asset.mediaType == .image || asset.mediaType == .video,
      !asset.mediaSubtypes.contains(.photoScreenshot), !asset.mediaSubtypes.contains(.videoScreenRecording)
    else { return nil }
    var item: [String: Any] = [
      "id": asset.localIdentifier,
      "video": asset.mediaType == .video,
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

  /// Opens a photo, or a frame of a video. A large one is downloaded from iCloud when it is not on the phone.
  private func open(_ asset: PHAsset, size: Int) async throws -> UIImage {
    let options = PHImageRequestOptions()
    options.deliveryMode = .highQualityFormat
    options.resizeMode = .fast
    options.isNetworkAccessAllowed = size > largestThumbnail
    options.progressHandler = { progress, _, _, _ in self.sendEvent("onDownload", ["id": asset.localIdentifier, "progress": progress]) }
    // A small picture fills a square, so its short side must be large enough. iOS never makes a picture larger here.
    let long = Double(max(asset.pixelWidth, asset.pixelHeight, 1)), short = Double(max(min(asset.pixelWidth, asset.pixelHeight), 1))
    let scale = min(1, Double(size) / (size > largestThumbnail ? long : short))
    let target = CGSize(width: Double(asset.pixelWidth) * scale, height: Double(asset.pixelHeight) * scale)
    return try await withCheckedThrowingContinuation { continuation in
      PHImageManager.default().requestImage(for: asset, targetSize: target, contentMode: .aspectFit, options: options) { image, info in
        if let image {
          continuation.resume(returning: image)
        } else {
          continuation.resume(throwing: info?[PHImageErrorKey] as? Error ?? PhotoIndexError(message: "The photo could not be opened"))
        }
      }
    }
  }

  /// A square with round corners and an amber edge, 61 points wide, three pixels for each point. The Android version draws the same.
  private static func drawMapPicture(_ file: URL, to: URL) throws {
    let small = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 400] as CFDictionary
    guard let source = CGImageSourceCreateWithURL(file as CFURL, nil), let photo = CGImageSourceCreateThumbnailAtIndex(source, 0, small) else {
      throw PhotoIndexError(message: "The picture could not be opened")
    }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 3
    let png = UIGraphicsImageRenderer(size: CGSize(width: 61, height: 61), format: format).pngData { context in
      let edge = UIBezierPath(roundedRect: CGRect(x: 1.25, y: 1.25, width: 58.5, height: 58.5), cornerRadius: 13.25)
      context.cgContext.saveGState()
      edge.addClip()
      let scale = 58.5 / Double(min(photo.width, photo.height))
      let size = CGSize(width: Double(photo.width) * scale, height: Double(photo.height) * scale)
      UIImage(cgImage: photo).draw(in: CGRect(x: (61 - size.width) / 2, y: (61 - size.height) / 2, width: size.width, height: size.height))
      context.cgContext.restoreGState()
      UIColor(red: 1, green: 181 / 255, blue: 71 / 255, alpha: 1).setStroke()
      edge.lineWidth = 2.5
      edge.stroke()
    }
    try FileManager.default.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
    try png.write(to: to, options: .atomic)
  }

  private static func write(_ image: UIImage, to file: URL) throws {
    guard let data = image.jpegData(compressionQuality: 0.82) else { throw PhotoIndexError(message: "The picture could not be saved") }
    try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try data.write(to: file, options: .atomic)
  }

  private func loadVideo(_ asset: PHAsset) async throws -> AVAsset {
    let options = PHVideoRequestOptions()
    options.isNetworkAccessAllowed = true
    options.progressHandler = { progress, _, _, _ in self.sendEvent("onDownload", ["id": asset.localIdentifier, "progress": progress]) }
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

  private static let previews = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("previews", isDirectory: true)
  /// Small copies of phone photos, so lists open fast. They can always be made again.
  private static let pictures = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("pictures", isDirectory: true)

  /// The small copies, and the slow motion videos that were made to play them.
  private static func temporaryFiles() -> [URL] {
    let files = { (folder: URL) in (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.fileSizeKey])) ?? [] }
    return files(pictures) + files(FileManager.default.temporaryDirectory).filter { $0.pathExtension == "mov" }
  }

  private static func ms(since start: CFAbsoluteTime) -> Int {
    Int((CFAbsoluteTimeGetCurrent() - start) * 1000)
  }
}
