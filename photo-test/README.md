# Photo library test

A small app for checking on real phones what the investigation could only check on simulators. It reads where and when photos and videos were taken, and shows the numbers on one screen.

It also draws those places on a Mapbox globe, to find out whether the globe is reliable and fast enough for Afterglobe.

It is a test, not the start of Afterglobe. There is no design work in it.

Run every command below from this `photo-test` folder.

## Mapbox key

1. Create a free account at [mapbox.com](https://account.mapbox.com/).
2. Open **Access tokens** and copy the **Default public token**. It starts with `pk.`.
3. Paste it between the quotes in `mapbox-key.ts` and save the file.

The public key is the only one needed. Never put a secret key (`sk.`) there. Without a key the app still works, but has no globe.

## Android phone

1. On the phone, turn on **Developer options**, then **USB debugging**.
2. Connect the phone with a cable and accept the question that appears on it.
3. Run:

```bash
npm run phone:android
```

The app works without the computer after that. It uses the internet only for the map.

## iPhone

1. Run `npm run ios:open`. It opens the project in Xcode.
2. In Xcode, open **Settings > Apple Accounts** and add your Apple ID. A free one is enough.
3. Select the **AfterglobePhotoTest** project, then the target with the same name, then **Signing & Capabilities**. Choose your team. If Xcode says the bundle identifier is taken, change it to something of your own.
4. Connect the iPhone and turn on **Settings > Privacy & Security > Developer Mode** on it.
5. Choose the iPhone at the top of the Xcode window and press Run.
6. If the iPhone says the developer is not trusted, allow it in **Settings > General > VPN & Device Management**.

With a free Apple ID the app stops opening after 7 days. Press Run again to renew it.

## What to check

| Step | What we learn |
|---|---|
| Tap **Scan the last 14 days** and allow all photos | What a new user would see first |
| Tap **Scan older photos too** | How many of all your photos and videos have a place, and how long a full library takes |
| Android: look at the counts for camera, chat app and other | Why photos have no place: the camera did not save it, a chat app removed it, or the app could not read the file |
| Compare a few of the latest items with the map in your gallery app | Whether the places are correct |
| Take one photo and delete another, then tap **Check for changes** | Whether the app finds exactly what changed |
| Close the app fully, take a photo, open the app, and check again | Whether that also works after a restart |
| iPhone: tap **Check iCloud photos** | Whether photos that are only in iCloud still show their place |
| Tap **Reduce a video** | How long a real 4K video takes, and whether its place and date survive |
| In phone settings, change access to selected photos, then scan again | What the app sees with limited access |
| Android: scan a phone that has videos copied from an iPhone | Whether those videos lose their place, as in the emulator |

## What to check on the globe

| Step | What we learn |
|---|---|
| Close the app fully and open it again, 10 times. Look for a globe that stays dark, and read the line under it. | Whether this phone has Mapbox's [blank globe bug](https://github.com/mapbox/mapbox-maps-ios/issues/2436) |
| Tap **20,000 test dots**, then spin and zoom | Whether the globe stays smooth with a large library |
| Tap **Open the photo test**, scan, then **Open the globe** | Whether your own photos are in the right places |

Photos and their places stay on the phone. Mapbox receives requests for the map pieces on the screen, so it can see which areas you look at. Its usage reporting is turned off, and the app does not ask for the phone's own location.

**Share results** sends the numbers as text. It does not include photos or places.

## How it is built

- Plain React Native 0.88 with the `expo` package and `expo-media-library`, which asks for photo access.
- `modules/photo-index` is our own Swift and Kotlin code. It reads the library, finds changes and reduces video.
- `GlobeScreen.tsx` draws the globe with `@rnmapbox/maps`. `globe.ts` has the test dots and the blank globe check.
- `library.ts` counts the results and remembers the last check. It saves item IDs on the phone, never places.

Checks: `npm test`, `npm run types` and `npm run lint`.
