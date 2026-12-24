# Task 1. Project setup

**Goal:** an empty Afterglobe app in `app/` that builds, starts and opens on Android and iPhone.

Read [README.md](README.md) and [reference.md](reference.md) first.

## Git first

1. Create a `.gitignore` in the `Afterglobe` folder **before** the first commit. It must leave out `mapbox-key.ts`, `node_modules/`, `Pods/`, `build/`, `.gradle/`, `.cxx/`, `*.apk`, `*.aab`, `*.ipa`, `local.properties` and `.DS_Store`.
2. Start Git in that folder, use `main` as the main branch, and connect it to the repository in the README, using the SSH address. The PRD, designs, photos, `photo-test` and `app` belong together. Without build files and packages, they are small (designs 28 MB, photos 9 MB).
3. Before every upload, check that no commit contains the key. Search for the exact value from `mapbox-key.ts` and print only file names, never the key.

## Steps

1. Create a plain React Native 0.88.2 app with TypeScript in the `app` folder inside `Afterglobe`. Name: `Afterglobe`. App ID: `com.afterglobe.app` on both platforms.
2. Add `expo` and connect Expo modules in both native projects. `photo-test` is the working example: compare `AppDelegate.swift`, `SceneDelegate`, `Info.plist`, `Podfile`, `settings.gradle`, `build.gradle`, `MainApplication`, `babel.config.js` and `metro.config.js`.
3. Add Mapbox, as described in the traps.
4. Copy `photo-test/modules/photo-index` without its `android/build` folder. Task 3 changes it.
5. Copy `photo-test/mapbox-key.ts` without printing it. Add it to `.gitignore`.
6. Permissions:
   - **Android:** the photo, video, selected-photos and `ACCESS_MEDIA_LOCATION` permissions, plus internet for the map. Remove the phone's own location. Keep `allowBackup="false"`, because the database will hold places.
   - **iOS:** `NSPhotoLibraryUsageDescription` with a clear reason, for example: "Afterglobe shows your photos and videos on a globe, where you took them. They stay on your phone." Keep `PHPhotoLibraryPreventAutomaticLimitedAccessAlert`.
7. Portrait only on phones (changed later: the app also works on its side), dark splash screen in `#05080F` so there is no white flash.
8. Set up Jest, ESLint and the type check with the same scripts as `photo-test`: `test`, `types`, `lint`, `phone:android`, `ios:open`.
9. Suggested folders: `src/screens`, `src/components`, `src/data` (photos, database), `src/globe`, `src/theme`, `src/text.ts`.
10. Write a short `app/README.md`: how to install on a phone, and where the key goes.

An app icon does not exist. Use a plain temporary one, and tell the user.

## Done when

- A release build installs and opens on your own Android emulator and iPhone simulator.
- The final Android app asks for no location permission. Check the built app, not only the source file.
- `npm test`, `npm run types` and `npm run lint` pass.
- `git check-ignore app/mapbox-key.ts photo-test/mapbox-key.ts` lists both files.
