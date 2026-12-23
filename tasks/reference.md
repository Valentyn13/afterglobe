# Reference

Facts that several tasks need. Checked on 23 December 2026 unless it says otherwise.

## Versions that work together

The test app builds with these on both platforms:

| | |
|---|---|
| React Native 0.88.2, React 19.3.0, TypeScript 6.0.3 | Expo's setup guide was written for 0.88. Do not move to 0.89 now. |
| `expo` 58.1.5, `expo-media-library` 58.0.15 | |
| `@rnmapbox/maps` 10.3.19 | Brings Mapbox 11.33 |
| `react-native-safe-area-context` 5.11.1 | |
| Lowest versions: iOS 16.4, Android 11 (`minSdkVersion` 30) | From the PRD |
| Android: `compileSdkVersion` 37, `targetSdkVersion` 36, build tools 37.0.0, Kotlin 2.2.0, Gradle 9.4.1, Java 17 | Copy from `photo-test/android` |
| This Mac: Node 24.4.1, Xcode 27.2, CocoaPods 1.16.2 | |

**Add libraries with `npx expo install <name>`.** It picks the version that fits Expo 58. The newest version on npm is often too new: for example, Expo 58 expects `react-native-reanimated` 4.7.1, and npm has 4.9.0. For React Navigation and other libraries that Expo does not list, use the newest version that accepts React Native 0.88.

Suggested, not tried yet: `expo-sqlite` (storage), `expo-image`, `expo-video` (viewer), `expo-haptics`, `react-native-screens` with React Navigation, `react-native-gesture-handler`, `react-native-reanimated` with `react-native-worklets`, `@shopify/flash-list`, `react-native-svg` with `lucide-react-native` (icons; the designs appear to use the Lucide set).

## Traps we already hit

**Building**
- `pod install` fails with a Unicode error unless you run it as `LANG=en_US.UTF-8 pod install`.
- npm with `--prefer-offline` installed outdated versions. Do not use it.
- Apps built with the iOS 27 SDK crash at launch without scene-based startup. Copy `SceneDelegate`, `AppDelegate` and the scene part of `Info.plist` from `photo-test/ios`.
- The keys `RCTNewArchEnabled` (iOS) and `newArchEnabled` (Android) are on.

**Photos**
- Do not use `@react-native-camera-roll/camera-roll`: it loses the minus sign in Android video coordinates, so Lisbon lands near Sardinia.
- `expo-media-library` gives no location in its bulk list. Use it only for permission and the selected-photos picker. Our own module reads the photos.
- A location of exactly `0, 0` means "hidden or missing", not a real place. Our module already handles this.
- Android needs `ACCESS_MEDIA_LOCATION` for photos **and** videos.
- With "selected photos" access on Android, asking for permission again opens the picker. Call `getPermissionsAsync` first, and request only if access is missing. This access can also expire, so check it every time the app opens.
- With "selected photos" access, older photos added to the selection are not reported as new. Do a full scan each time.
- iOS reports photos as edited when the user did nothing, and reports deleted photos the app never knew. Ignore both.
- The last batches can arrive after the scan says it has finished. `photo-test/library.ts` shows how to wait for them.
- iPhone videos copied to an Android phone may have no readable location. They go to Unplaced.

**Mapbox**
- Only the **public** key (`pk.`) is needed. Older guides also ask for a secret download key. That is outdated.
- `ios/Podfile` needs `$RNMapboxMaps.pre_install` and `.post_install`. `android/build.gradle` needs the Mapbox repository. Copy both from `photo-test`.
- The package adds permissions for the phone's own location. We do not need them. `photo-test/android/app/src/main/AndroidManifest.xml` shows how they are removed.
- Call `Mapbox.setTelemetryEnabled(false)`. Keep the Mapbox logo and the info button visible, because Mapbox requires them.
- **Open bug:** a globe that is on screen while the app starts can stay blank with no error, reported on about half of cold starts, mainly on iPhone ([mapbox-maps-ios#2436](https://github.com/mapbox/mapbox-maps-ios/issues/2436)). In our tests it never happened: 10 of 10 starts were fine on an iPhone simulator with a stand-in map, and 10 of 10 on an Android emulator with the real map. The user also said it always shows on their Samsung. **No real iPhone has been tested.** `looksBlank` in `photo-test/globe.ts` detects it by comparing the map's center with the place it should have opened at. That place is fixed in the test app (`START`), so in the real app compare with the place you actually asked for. The report says that making a new map does not help, but leaving the screen and coming back does.
- A map error during start can fix itself when the internet comes back. Do not keep showing it after the map has loaded.

**Unexplained:** once, a temporary iPhone simulator showed that photo access was allowed and a scan had run, although nobody was known to have tapped anything. It did not happen again in 5 clean starts. If the app ever reads photos without the user's action, treat it as a serious bug.

## The user's phone

Samsung Galaxy A05s, Android 15, a budget model, so it is a good test for speed.

- 852 items were read in 3.1 s, and the first 200 in 1.0 s.
- **Only 11 of 665 photos and 0 of 65 videos have a place.** The user says their camera photos have no location. The camera's location setting is probably off, but this is not confirmed.
- So on this phone the globe will look nearly empty, and almost everything goes to **Unplaced**. That screen matters more than the designs suggest, and it must work well with hundreds of items.

## Look

Dark only. There is no light design.

**Colors** (names from the Figma file, values from the SVGs)

| Name | Value | Used for |
|---|---|---|
| background | `#05080F` | Screens |
| surface | `#11151D` | Cards and groups. Sheets over the globe: 96% |
| surface-raised | `#1E242F` | Quiet buttons, choices, inputs |
| separator | `#2B323E` | Lines, borders |
| text-primary | `#FFFFFF` | |
| text-secondary | `#AEB6C4` | |
| kept | `#FFB547` | **Only** for kept memories. Text on it: `#1B1204` |
| danger | `#FF6961` | Delete |
| On white buttons | `#0B0E14` | Button text |
| Glass button over the globe | `#1A212E` at 78%, white border at 16% | Back, pills |
| Tab bar | `#171C26` at 94%, white border at 16%, selected tab white at 14% | |
| Phone photo dot | `#33405A` at 82%, white border at 55% | |
| Selected segment | `#5C6373` | Year / Month / Dates |
| Switch on | `#30D158` | |
| Quiet icons, arrows | `#7E8798` | |

White marks a selected answer. Amber never does, because it means "kept".

**Text:** Inter, plus Schibsted Grotesk Bold only for the name "Afterglobe" on the globe. Both are free under the SIL Open Font License, so include the license files. Neither font is installed on this Mac.

| Style | Size / weight / letter spacing |
|---|---|
| Large title | 32 / 700 / -0.7, lines 39 apart |
| Title | 21 / 700 / -0.38 |
| Headline, buttons | 16 / 600 / -0.22 |
| Body | 16 / 400 / -0.19, lines 22 apart |
| Subhead | 14.5 / 400 or 600 / -0.13 |
| Footnote | 13 / 400 or 600 / -0.05 |
| Small labels, counts | 11 / 600 / 0 |
| App name | Schibsted Grotesk 26 / 700 / -0.39 |

**Shapes:** the designs are 393 × 852. Side margin 24 on first-launch screens and 16 elsewhere. Large buttons are 50 high and fully round. Answer rows are 56 high with radius 16. Sheets have radius 32 (floating) or 40 (bottom). The tab bar is 62 high and 361 wide. Touch areas are at least 44.

## Text that changes in this phase

The designs promise an account and a cloud copy. Until those exist, use the text on the right. Keep all text in one file, so the original wording is easy to bring back.

| Where | In the design | Use now |
|---|---|---|
| Welcome | Get started, Log in | Only "Get started" |
| Onboarding 7 | "Photos you keep are safe in your account, even if you lose your phone. The rest stay on your phone." | "Photos you keep light up the place where you took them." |
| Onboarding 8 button | "Create account" | "Continue" |
| Photo access (5b) | "They stay on your phone. We upload only the ones you choose to keep." | "They stay on your phone." |
| No photo access (1b) | "They stay on your phone unless you keep them." | "They stay on your phone." |
| Offer older photos (1f) | "They stay on your phone. We upload only the ones you keep." | "They stay on your phone." |
| No internet (1e) | "1 upload is waiting. It continues on Wi-Fi." | "Some parts of the map may be missing." |

"Nothing has been uploaded" (5d) and "Nothing is uploaded" (1g, 1h, 1i) are true now, so keep them.

One thing to be exact about: photos and their places never leave the phone, but Mapbox does receive requests for the map areas on the screen. Say so in Privacy.

## Where the PRD and designs disagree

- **Onboarding answers:** the designs show one already selected. The PRD says nothing is selected in advance, and Continue works only after a choice. Follow the PRD.
- **"Older" on the globe:** the PRD calls the button "Add older photos". The full name did not fit, so it says "Older" with a plus. Give it the full name for screen readers.
- **Trip filter:** the PRD wants a filter for "one year or one trip period", but nothing says what a trip is. Build years only.

## Screens with no design

Place view, the photo viewer, selecting photos, Unplaced and placing on the map, hidden areas, the year menu, Memories by date, Help, Privacy, and most empty states.

Build them from the existing parts and the same style. Show the user screenshots from your own simulator, and get their OK before you polish.
