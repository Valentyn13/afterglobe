# Can Afterglobe read the user's photos and their locations?

Technical investigation for PRD v4 (Living Globe). 23 December 2026.

## Answer

**Yes, on both platforms, from React Native, with one custom native module.** Every photo-related need in the PRD has a public API on iOS and Android. No existing React Native library covers all of them.

The largest risk is store approval, not code. Google must approve broad photo access, and Apple's rules prefer the system picker.

| | iOS | Android |
|---|---|---|
| Read the whole library | Yes, with full access | Yes, with full access and Google Play approval |
| Photo location | Yes, a ready-made field | Yes, by opening each file, with an extra permission |
| Video location | Yes, the same field | Yes for normal Android videos, with the same extra permission |
| Find what is new since last open | Yes, iOS 16+ | Yes, Android 11+ |
| User shares only some photos | Supported | Supported on Android 14+, but access expires |
| Photos stored only in the cloud | iCloud originals can be downloaded | **Not available** if they are only in Google Photos |
| Checked by | Documentation and a test on an iOS 27.2 simulator | Documentation, Android source, a test on an Android 16 emulator, and one real phone with Android 15 |

**No physical iPhone has been tested.** On Android, one real phone has been. iCloud-only photos were checked in the documentation only.

## What we tested on iOS

A small test app ran on an iOS 27.2 simulator.

| Test | Result |
|---|---|
| Location of JPEG and HEIC photos | Correct, including south and west coordinates |
| Location of videos, iPhone and Android style | Correct |
| New photo since a saved marker | Found exactly the one photo we added |
| Only selected photos shared | Saw exactly the photo and video we chose, both with their location |
| Read place, date and type of 3,012 items | About 0.07 s. The first 200 took under 0.02 s. |
| Reduce a 5-second 4K video to 1080p | 2.2–2.6 s, with sound |

At that rate, 20,000 items would take about half a second. These are simulator figures on a fast Mac, so real phones will be slower, but iOS is clearly not the slow platform.

**Location and date survive the 1080p step.** We checked this on the Mac with Apple's same video exporter. MOV and MP4 copies both kept them. Android's built-in reader cannot see the location in either file, so always save location and date in our own database, not only inside the video.

## What we tested on Android

A small test app read files with known coordinates on an Android 16 emulator.

| File | Without `ACCESS_MEDIA_LOCATION` | With it |
|---|---|---|
| JPEG and HEIC photo | `0, 0` | Correct |
| MP4 video, location stored the usual Android way | Empty | Correct |
| MOV video, location stored the iPhone way | Not tested | **Empty** |

1. **Video needs the permission too.** Google's guide says videos need no extra permission. The test and the Android 17 source both show the location is removed without it. This answers the PRD's "Test this first".
2. **A hidden location can look like a real one.** Android's built-in EXIF reader returned `0, 0`, a point in the Atlantic, not "no location". Treat exactly `0, 0` as Unplaced, or every hidden photo lands on one spot.
3. **iPhone videos copied to an Android phone** will go to Unplaced unless we read that format ourselves. The test file was made with Apple's video exporter.
4. **New photo detection works.** The app saved a marker, one photo was added, and the query returned exactly that photo.

**Speed**

| | Items | One at a time | Four at a time |
|---|---|---|---|
| Photos | 3,000 | 15.8 s | 2.6–3.0 s |
| Videos | 150 | 4.6 s | 1.3 s |

The first 200 photos were ready in about 0.7 s with four at a time. At that rate, 20,000 photos take roughly 20 seconds. The PRD target of first dots within 10 seconds looks realistic if we show results in batches. These are emulator figures on a fast Mac with small files already in memory. Expect real phones to be slower, and measure them.

## iOS

| PRD need | How | Notes |
|---|---|---|
| Permission | PhotoKit, `.readWrite` | The user can choose full access, selected photos, or none |
| Location, date, type | `PHAsset.location`, `creationDate`, `mediaType` | Same fields for photos and videos. No file needs opening, so indexing is very fast. |
| New since last open | `fetchPersistentChanges(since:)` | iOS 16+. Reports added, changed and deleted items. The saved marker can expire, and then we rescan. |
| Selected photos only | `presentLimitedLibraryPicker` | Powers the "Add more photos" button |
| Leave out screenshots | `photoScreenshot`, `videoScreenRecording` | Built-in labels |
| Original in iCloud | `isNetworkAccessAllowed` with progress | Off by default, so we must turn it on |
| Reduce video to 1080p | `AVAssetExportSession`, 1920x1080 preset | Never enlarges smaller videos. Location and date were kept in our test. |
| Background upload | Photos upload extension (iOS 26.1+), or a background `URLSession` | See below |

**The new upload extension fits only part of the job.** iOS can upload chosen library items while the app is closed. It needs full photo access, and it uploads files as they are in the library, so our reduced 1080p videos need the normal background upload. Start with the normal one for everything. The extension's protocol also changed in iOS 27.

**The 1080p step works on Android.** On the emulator, a portrait 4K video stayed upright, and the copy kept its sound, location and original date. It took 8.2 s for 2 seconds of video and 14.7 s for 5 seconds. The emulator has no video hardware, so these times say little about real phones.

**Selected photos keep their location.** We shared two photos out of about 3,160. The app saw exactly those two, with correct places.

### On a real phone

The [test app](photo-test/README.md) scanned a real library on a Samsung Galaxy A05s, a budget phone, with Android 15 and full access.

| | Result |
|---|---|
| Items | 852 |
| Photos with a place | **11 of 665 (2%)** |
| Videos with a place | **0 of 65** |
| Screenshots and recordings left out | 122 |
| First 200 ready | 1.0 s |
| Everything read | 3.1 s |

- **The places are correct.** The phone's owner checked them.
- **Speed is good.** At this rate, 20,000 items would take a little over a minute.
- **Almost everything would go to Unplaced: 719 of 730 photos and videos.** The owner says none of their camera photos have a place, so the camera was probably not saving it. This is not confirmed yet. One phone does not show how common this is, but a new user like this would see a nearly empty globe.

## Android

| PRD need | How | Notes |
|---|---|---|
| Permission | `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_VISUAL_USER_SELECTED`, `ACCESS_MEDIA_LOCATION` | Google says to request them together, to avoid several dialogs |
| List and dates | `MediaStore` query | Fast: 3,000 rows in about 0.1 s or less |
| Photo location | `ExifInterface` on each file | MediaStore's own location columns are always empty since Android 10 |
| Video location | `MediaMetadataRetriever` on each file | About 9 times slower per item than photos in the test |
| New since last open | `GENERATION_ADDED` and `getVersion()` | Android 11+. If the version changes, rescan. |
| Selected photos only | Ask for the permission again | Access to selected items expires. Recheck on every open. |
| Leave out screenshots | Folder name, such as `Screenshots` | No built-in label, so this is a guess that can miss some |
| Reduce video to 1080p | Media3 Transformer | Kept location and date in the test |
| Background upload | User-initiated data transfer (Android 14+), WorkManager below | Must be started while the app is visible |

**Photos that exist only in Google Photos will be missing.** Its "Free up space" tool deletes the phone's copy once it is backed up. Our app reads only what is on the phone, and Google removed read access to the full Google Photos library on 31 March 2025. Travellers with years of photos are the people most likely to notice. The app should explain it, because the globe will look incomplete with no visible reason.

## React Native libraries

We read the source code of the current versions.

| Library | Good for | Gaps |
|---|---|---|
| `expo-media-library` 58.0.15 | Permissions, selected-photos picker, albums, live change events | The bulk query returns **no location**; it must be requested one photo at a time. On Android it reads location with a photo-only reader, so expect none for videos. No "changes since last open" on either platform. |
| `@react-native-camera-roll/camera-roll` 7.10.2 | Returns location in pages, for photos and videos | **Wrong video coordinates on Android** (below). No "changes since last open". |

**The camera-roll bug:** it drops the plus or minus sign from Android video coordinates. A video from Lisbon (`38.72, -9.14`) becomes `38.72, 9.14`, in the sea near Sardinia. Rio de Janeiro lands in Saudi Arabia. It affects everything west of Greenwich or south of the equator, and is still in the project's main branch. We reproduced the parsing with the library's own expression.

### Recommendation

Use a **plain React Native app and add only the Expo modules we need**. Expo officially supports this.

| Part | Use |
|---|---|
| App | Plain React Native, with our own `ios` and `android` folders |
| Permissions and "Add more photos" | `expo-media-library` |
| Scanning, finding new photos, preparing uploads | **One custom module** in Swift and Kotlin, written with Expo's module tools |
| Everything else | Any React Native library |

The custom module does three things:

```ts
scanLibrary({ from, to }, onBatch): Promise<ChangeToken>  // id, type, date, lat/lng, isScreenshot
changesSince(token): Promise<Changes | 'rescan'>   // added, updated, deleted
exportForUpload(id, { maxHeight: 1080 }): Promise<File>  // downloads from iCloud if needed
```

The scan runs in native code, four files at a time on Android, and sends batches to the screen. Save the index in an on-device database.

**What this setup means**

- `expo-media-library` needs the base `expo` package, which also brings a few small modules such as file system, fonts and constants. Expo Go, Expo's cloud builds and an Expo account are not needed.
- We add permissions by hand: the photo access text in `Info.plist`, and the four Android permissions, including `ACCESS_MEDIA_LOCATION`, in `AndroidManifest.xml`.
- We update the native project files ourselves with each React Native version.
- Apps built with the iOS 27 SDK must use Apple's scene-based startup, or they crash at launch. Our first test app did. Expo's setup guide includes this step.
- Start on **React Native 0.88**. Expo's current setup guide is written for it, while the newest version is 0.89.1.

**Alternative: no Expo at all.** The custom module could also handle permissions and the picker. That means fewer dependencies, but more native code to write and maintain.

**We built an app this way, and it works on both platforms.** It is in [photo-test](photo-test/README.md): React Native 0.88.2, `expo`, `expo-media-library` and our own Swift and Kotlin module. On the Android emulator it read 3,163 items in 3.1 s, with the first 200 ready in 0.35 s. On both platforms it found new photos that were added while it was fully closed.

Two things it taught us:

- **Changing the photo selection needs a full scan.** Older photos the user adds to the selection are not reported as new.
- **iOS reports edits the user did not make.** The system updates its own photo details in the background, so an "edited" photo often has nothing new to show.

Suggested minimum versions: **iOS 16.4 and Android 11**. Expo's setup requires iOS 16.4, and Android's change tracking starts in Android 11.

## Store approval

| Risk | What the rule says | What to do |
|---|---|---|
| **Google Play: highest risk** | Broad access is allowed only if the core function needs it and the system picker is not enough. Gallery apps are the named example. In force since 28 May 2025. | Declare that the core feature is a map of the whole library, built without picking photos one by one. Prepare a short video. |
| **Apple 5.1.1(iii): not in the PRD** | "Where possible, use the out-of-process picker" instead of full photo access | Explain the same in the review notes, and work properly with selected photos only |
| Apple 5.1.1(v), login first | Already in the PRD | No change |

**The fallback has improved.** Android's system picker used to remove location. Since Android 17.1 an app can ask for it, and the user decides. If Google refuses broad access, a "choose photos to place" version is possible on those phones, but it loses the automatic globe and the New card.

## Suggested PRD changes

1. Section 8, photo picker: location is now possible from Android 17.1, if the user agrees.
2. Section 8, Android video: needs the same location permission as photos.
3. Section 8: add Apple guideline 5.1.1(iii).
4. Section 4.8: add "Photo is only in Google Photos: it does not appear, and the app explains why".
5. Section 4.8, Screenshots: exact on iOS, best effort on Android.
6. Add minimum versions: iOS 16.4 and Android 11.

## Still to check on real phones

The [test app](photo-test/README.md) measures most of this.

- iOS: scan time for 20,000 items on an older iPhone, and whether iCloud-only items have a location before download. We expect so, but Apple's pages do not say.
- Android: how many photos have a place on other people's phones, and why so few did on the first one.
- Android: battery use, a large library, and photos from Xiaomi and other cameras.
- iOS: 4K to 1080p time and battery on an older iPhone, and whether rotation and HDR colours survive.
- Android: 4K to 1080p time and battery, and whether HDR colours survive.
- Globe speed with 20,000 points. Not part of this investigation.

## Sources

**Apple:** [PHAsset.location](https://developer.apple.com/documentation/photos/phasset/location) · [Persistent changes](https://developer.apple.com/documentation/photos/phphotolibrary/fetchpersistentchanges(since:)) · [Limited library](https://developer.apple.com/documentation/photokit/delivering-an-enhanced-privacy-experience-in-your-photos-app) · [iCloud downloads](https://developer.apple.com/documentation/photos/phassetresourcerequestoptions/isnetworkaccessallowed) · [Background upload](https://developer.apple.com/documentation/photokit/uploading-asset-resources-in-the-background) · [Media labels](https://developer.apple.com/documentation/photos/phassetmediasubtype) · [1080p preset](https://developer.apple.com/documentation/avfoundation/avassetexportpreset1920x1080) · [Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)

**Android:** [Media access and location](https://developer.android.com/training/data-storage/shared/media) · [Selected photos access](https://developer.android.com/about/versions/14/changes/partial-photo-video-access) · [MediaStore reference](https://developer.android.com/reference/android/provider/MediaStore) · [Location removal source code](https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/android17-release/src/com/android/providers/media/util/RedactionUtils.java) · [User-initiated transfers](https://developer.android.com/develop/background-work/background-tasks/uidt) · [Media3 Mp4Muxer](https://developer.android.com/reference/androidx/media3/muxer/Mp4Muxer)

**Google Play and Photos:** [Photo and video permissions](https://support.google.com/googleplay/android-developer/answer/14115180) · [Google Photos API changes](https://developers.google.com/photos/support/updates) · [Free up space](https://support.google.com/photos/answer/6128843)

**Libraries:** [Expo modules in a plain React Native app](https://docs.expo.dev/bare/installing-expo-modules/) · [Expo's module tools](https://docs.expo.dev/modules/overview/) · [expo-media-library](https://docs.expo.dev/versions/latest/sdk/media-library/) · [camera-roll source](https://github.com/react-native-cameraroll/react-native-cameraroll/blob/master/android/src/main/java/com/reactnativecommunity/cameraroll/CameraRollModule.java)
