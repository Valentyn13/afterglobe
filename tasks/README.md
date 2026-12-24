# Build Afterglobe: start here

Written on 23 December 2026 for a new Claude session that has not seen the earlier work. Read this file and [reference.md](reference.md) first, then do the tasks in order.

## What we are building

Afterglobe is a phone app that shows the user's photos and videos on a 3D globe, where they were taken. The user keeps the ones they love, and those places light up.

**This phase:** a working iPhone and Android app that uses only the photos on the phone. The user asked for it in these words:

> "lets start doing the app, for now without login and uploading on the cloud. Just UI and work with local photos on the phone, but you can already do screens, UI, settings etc."

| In this phase | Not in this phase |
|---|---|
| Welcome, onboarding, photo access | Sign up, log in, reset password, account screens |
| Globe, clusters, older photos, year filter | Any server, upload, upload progress, "waiting" states |
| New, Memories, Profile and Settings tabs | Web version |
| Place view, photo viewer, Unplaced, hidden areas | Reducing videos to 1080p (it already works in the test app) |
| Keeping memories **on this phone** | Store release |

## Where things are

Everything is in the `Afterglobe` folder, one level above this one.

| Path | What it is |
|---|---|
| [PRD.md](../PRD.md) | The product rules, v7. It decides how things behave. |
| [designs/](../designs/) | Overview images. `designs/figma-import/` has one SVG per screen, with exact text, sizes and colors. They decide how things look. |
| [photo-test/](../photo-test/) | A working test app: photo reading in Swift and Kotlin, and a Mapbox globe. **Reuse its code. Do not build the real app inside it.** |
| [PHOTO-ACCESS-INVESTIGATION.md](../PHOTO-ACCESS-INVESTIGATION.md) | What iOS and Android allow, with test results |
| [photos/](../photos/) | Example photos and globe pictures, with [credits](../photos/CREDITS.md) |
| [app/](../app/) | The real app, created in task 1. Its [README](../app/README.md) says how to install it. |

Open the session in the `Afterglobe` folder, so that the `mobile-taste` skill in `.claude/skills` is available. Use it when building screens. Where it disagrees with the designs, the designs win.

## Tasks

Update the status here as you go.

| # | Task | Status |
|---|---|---|
| 1 | [Project setup](01-project-setup.md) | Done on 23 December 2026. Tested on an Android 14 emulator and an iPhone 17 simulator (iOS 27.2), not on a real phone |
| 2 | [Look, shared parts and navigation](02-design-and-navigation.md) | Done on 24 December 2026. Tested on an Android 16 emulator (small, normal and large size, and 130% text) and an iPhone 16 simulator (iOS 18.5), not on a real phone. Screens that later tasks build say "Not ready yet" |
| 3 | [Photos and storage](03-photos-and-storage.md) | Done on 24 December 2026. Tested with example photos on an Android 14 emulator and an iPhone 16 simulator (iOS 18.5), up to 3,000 photos, not on a real phone. Not tested: iCloud downloads. Adding a month and keeping work, but their screens come in tasks 5 and 6. Until then they are under Profile in development builds |
| 4 | [Globe](04-globe.md) | Built on 24 December 2026, but not finished: the user has not tried it on their phone. They said "Not now" to installing it, so ask again after task 5. Tested with example photos on an Android 14 emulator (normal and small size) and an iPhone 17 simulator (iOS 27.2). The globe showed in 10 cold starts in a row on both. 20,000 test photos with 500 test memories moved at 60 frames a second on the emulator. Not tested: a real phone, a small iPhone, and an iPhone without internet |
| 5 | [First launch](05-first-launch.md) | Built on 24 December 2026, but not finished: the user has not gone through it on their phone or checked the new texts. Tested with example photos on an Android 14 emulator (normal and small size), an iPhone 17 simulator (iOS 27.2) and an iPhone SE simulator (iOS 18.5): all photos, selected photos, refused, allowed later, nothing recent, no places, and closing the app in the middle. Large text was checked on the small Android size. Not tested: a real phone, and a screen reader |
| 6 | [New, Keep, Place view and viewer](06-keep-and-view.md) | Built on 24 December 2026, but not finished: the user has not kept photos on their phone or checked the new screens, which have no design. Tested with example photos on an Android 14 emulator (normal and small size with 150% text), an iPhone 17 simulator (iOS 27.2) and an iPhone SE simulator (iOS 18.5, large text): keeping, closing and opening the app, the move screen, removing, video, and a deleted original. 3,000 photos in one place were checked on Android and the iPhone 17, a full phone only on Android. Not tested: a real phone, iCloud downloads, and a screen reader |
| 7 | [Unplaced and hidden areas](07-unplaced-and-hidden-areas.md) | Built on 24 December 2026, but not finished: the user has not checked the new screens, which have no design, or tried them on their phone. Tested with example photos on an Android 14 emulator (normal and small size, 200% text, and placing without internet), an iPhone 17 Pro simulator (iOS 27.2) and an iPhone SE simulator (iOS 18.5, very large text). 1,200 photos without a place opened and scrolled well. 369 were placed and kept in a few steps, and later hidden and shown again. An area across the date line and near the poles is covered by automatic tests only. No text says how much is hidden, but close to the limit "Select what fits" shows how much room is left, so someone could work it out. Not tested: a real phone, hiding a video on a device, and a screen reader |
| 8 | [Memories, Profile and Settings](08-memories-profile-settings.md) | Built on 24 December 2026, but not finished: **the app is not installed on the user's phone yet**, which is the last point of the task, and the user has not checked the new screens. Dates, Help, Privacy, Credits and the license list have no design. Tested with example photos on an Android 14 emulator (normal and small size, 200% text), an iPhone 17 Pro simulator (iOS 27.2) and an iPhone SE simulator (iOS 18.5, largest text). 550 kept memories opened and scrolled on the small Android size and the iPhone SE. All photos, selected photos and no access were checked on Android. Clearing temporary pictures left every kept copy the same on Android and iPhone. A rare iPhone crash at the first start, which came with the globe in task 4, was found and fixed: 1 of 25 starts before, 0 of 100 after, on the iPhone SE simulator. The support address is still open. Privacy is a summary, not the legal policy. Not tested: a real phone, phone backups, selected photos on iPhone, what Mapbox really sends (read in its code and documents only), and a screen reader |
| 9 | [Final checks](09-final-checks.md) | To do |

After tasks 4, 5, 6 and 8, install the app on the user's phone and let them try it before you go on.

## Questions for the user

Nothing blocks task 1. Before task 9, ask whether the user has an iPhone to test on.

## Saving the work

The user created a repository for this project: https://github.com/Valentyn13/afterglobe.git

Checked on 23 December 2026:

- It is empty and **public**. The user was told that anyone can read the plan, designs and phone notes, and chose to keep it public.
- The folder on this Mac is not connected to it yet. Task 1 does that.
- **Connect with the SSH address:** `git@github.com:Valentyn13/afterglobe.git`. SSH on this Mac is signed in as the owner, `Valentyn13`, and a trial upload was accepted. The HTTPS address fails, because no login is saved for it. The GitHub tool (`gh`) uses another account, which can only read this repository, so it cannot open pull requests as the owner.

Rules:

- Use the Git name and email already set on this Mac. The user knows the email will be public, and is fine with it.
- **Everything uploaded can be read by anyone,** and stays in the history even if it is deleted later. Never upload keys, the user's own photos, screenshots that show them, or scan results with places.
- Work on a branch for each task, with small commits. Ask before the first upload, and before anything goes into `main` after that.
- **Never commit `mapbox-key.ts`**, build folders, or the built app (`.apk`, `.ipa`). The built app contains the key.

## Decided by the user

- React Native with **plain `ios` and `android` folders**. Not full Expo: only the Expo modules we need.
- **Mapbox** for the globe, with its **dark map** for now (24 December 2026). The night Earth with city lights from the designs can come later, as its own task.
- The globe starts with the **last 2 weeks** of photos. The user adds older ones when they want to.
- Onboarding screen 8 asks which older photos to add first.
- No login and no cloud in this phase.
- The code goes to the GitHub repository above, which stays public.
- The app ID is `com.afterglobe.app`, on both iPhone and Android.
- The app also works with the **phone on its side** (24 December 2026). Task 1 said portrait only, and the designs show only upright screens, so the layout on its side was made during the build.

## Suggested for this phase, not decided by the user

These follow from having no server. Use them, tell the user about them in your first message, and change them if the user disagrees.

1. **Keep is stored on this phone only.** Never write "Saved", "safe in your account" or "uploaded" in this phase, because it would not be true. The replacement texts are in [reference.md](reference.md#text-that-changes-in-this-phase).
2. **Kept memories get a preview copy inside the app**, about 1600 px on the long side. If the original is deleted from the phone, the memory stays on the globe, as the PRD asks, and the viewer says that only a preview is left. The full file is not copied, because that would double the space it takes.
3. **The limits apply now:** 500 photos, 50 videos, 1 minute per video. Otherwise users would keep more than can be uploaded later.
4. **Leave out what does nothing yet:** the Account and Uploads groups in Settings, the name and email in Profile, and "See your globe on a computer".

## Rules for working on this

- **Their phone is private.** The user's Samsung may be connected by cable. You may install and open the app on it. Never take screenshots of it, read its screen, or look at its photos. The user was promised this.
- **Use your own test devices.** Create a temporary simulator or emulator, and delete it afterwards. The iPhone 16 Pro simulator and the emulators `Medium_Phone` and `Pixel_8a` are the user's: do not install on them or change them without asking.
- **The Mapbox key** is in `photo-test/mapbox-key.ts`. Copy the file. Never print the key, put it in a message, or write it in any other file.
- **Do not change** the PRD, designs or `photo-test` unless the user asks.
- **Ask before downloading data files,** such as the place names in task 3. Packages from npm and CocoaPods are fine.
- **Say what is tested and what is not.** A simulator result is not a phone result.
- **Writing to the user:** plain, short English without technical terms. Ask one question at a time and recommend an answer.

## When a task is done

Every task has a "Done when" list. In addition, each time:

- Tests, type check and lint pass.
- The release build works on Android and iPhone. Builds and simulators together can overload this Mac (16 GB of memory), so do not run them all at once.
- You looked at each new screen next to its design, on a small and a large phone.
