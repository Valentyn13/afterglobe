# Afterglobe: Product Requirements Document

| | |
|---|---|
| **Status** | Draft v8, focused on one feature: Living Globe, with Trips and the backend |
| **Date** | 25 December 2026 |
| **Platforms** | iOS 16.4 or later and Android 11 or later, built with React Native. A view-only web version follows. |
| **Name** | "Afterglobe" is a working title. A quick search found no app with this exact name, but no trademark check has been done. |

**Changed from v7:** The backend is chosen and built, and photos and data are stored in the EU (section 7). Keeping a photo uploads it by itself, and a setting turns this off (section 4.7). All trips and hidden areas are saved in the account, also trips with nothing kept (sections 4.12 and 7). Logging out takes the memories off the phone (section 4.8). The app's owner and their friends test the app before the public launch. The web version will also be for sharing, and both come later (sections 4.11 and 10). [BACKEND.md](BACKEND.md) says how the backend works, and what is not built yet.

**Changed from v6:** Trips are added (section 4.12). The user starts a trip, and everything they take during it belongs to that trip. The filter on the globe shows one year or one trip.

**Changed from v5:** The globe starts with photos and videos from the last 2 weeks, not the whole library. The user adds older ones when they want to. Onboarding screen 8 now asks which older photos to add first.

**Changed from v4:** Minimum iOS and Android versions are added. Platform limits and special cases are updated after the [photo access investigation](PHOTO-ACCESS-INVESTIGATION.md).

**Changed from v3:** Users create an account or log in at first launch, before the app asks for photo access. Eight short onboarding screens come before sign up.

**Changed from v1:** Auto Stories and Echoes are removed. Phone photos show on the globe from the first launch, but only as faint dots read from the phone. Only photos and videos the user chooses are uploaded to our servers. Basic upload limits and a web version are added.

## 1. The idea

**Your life on a globe, one chosen memory at a time.**

You take photos and videos with the normal phone camera. Afterglobe finds them, reads where they were taken, and shows them on a 3D map of the Earth. You choose the ones that matter. Those are saved to your account and light up your globe.

## 2. The problem

- People take thousands of photos and rarely look at them again. The good ones are buried among screenshots, duplicates and receipts.
- A camera roll is sorted by date, but people often remember by place: "that beach in Portugal".
- Uploading a whole library is slow, uses a lot of storage and feels invasive.

## 3. Who it is for

The main user is a traveller, 20–40, who takes several trips a year. They want to see everywhere they have been and find the best moments from each place.

## 4. How Living Globe works

### 4.1 Two kinds of photos

This is the core rule of the product.

| | **Phone photos** | **Kept memories** |
|---|---|---|
| What they are | Photos and videos from the phone's library that the user has not chosen: the last 2 weeks at first, everything new after that, and any older period the user adds | Photos and videos the user chose to keep |
| On the globe | Small, faint dots, grouped into clusters by location | Bright thumbnails that light up the area around them |
| Where the file is | Only on the phone. The app does not make a second copy. | On the phone and on our servers |
| What we upload | Nothing, including the location | The photo in original quality or the video in up to 1080p, plus its location and date |
| If deleted from the phone | Disappears from the globe | Stays on the globe |
| On the web version | Never shown | Shown |
| On a new phone | Shown only if the photo is in that phone's library | Comes back after login |

For phone photos, the app stores only a small index on the device: a link to the photo, its location and its date. It may also keep temporary previews, which can be cleared at any time.

### 4.2 First launch

1. The user sees a welcome screen with the globe and two choices: **Get started** or **Log in**. Log in skips the onboarding. An account is required to use the app.
2. New users go through eight short onboarding screens (section 4.3), then create an account.
3. They sign up with email, Apple or Google. With email, they enter a 6-digit code each time they log in. There is no password.
4. The app explains why it needs photo access, and that nothing is uploaded unless they choose it. Then it asks for access.
5. Photos and videos from the last 2 weeks appear as faint dots where they were taken. Dots appear as the app reads them, so the user does not wait for it to finish.
6. A short message explains the rule: "These are only on your phone. Keep the ones you love to light up your globe."
7. The globe opens at the newest photo with a location. The user keeps their first memory there, or anywhere else, and that place lights up.
8. If the user chose a period on onboarding screen 8, the app offers to add it: "Add your photos from last year?" One tap adds them.
9. An **Add older photos** button lets them bring in other periods at any time (section 4.4).

No place is lit until the user keeps something there. This way the globe is interesting from the first minute, but still feels like theirs to build.

Creating an account uploads no photos. A user who logs in to an existing account sees their kept memories on the globe right away, even before giving photo access. The user stays logged in until they log out, so this happens once per phone.

The user can hide or show phone photos at any time with one button on the globe. The app remembers the choice.

### 4.3 Onboarding

Eight short screens show the main idea and ask questions the user answers by tapping. The goal is that the user thinks of a real memory before they are asked for an account.

| # | Screen | Type | What the answer does |
|---|---|---|---|
| 1 | Every photo has a place | Idea | |
| 2 | Which place do you miss most? A beach, an old street, a big view, a small café | Question | Sets the example photos on screens 3, 6 and 7 |
| 3 | Who was with you? My family, my partner, my friends, just me | Question | Added to the example memory on screen 7 |
| 4 | Your photos already make a map | Idea | |
| 5 | When did you last look through your old photos? This week, this month, some time this year, I can't remember | Question | Changes the short reply under the options |
| 6 | Which one would you keep? | Try it | The user keeps an example photo |
| 7 | It lights up your globe | Idea | Shows the example photo and their answers |
| 8 | Which older photos should we add first? This summer, last year, not now | Question | After photo access, the app offers to add that period |

- **Skip** is on every screen and goes straight to creating an account.
- Continue works after an option is selected. Nothing is selected in advance.
- The photos are examples that come with the app. They are never added to the user's globe.
- The answers stay on the phone and are not sent to our servers.
- For screen 8, "This summer" means the most recent summer where the user lives. The app reads the chosen period only after the user confirms it.

### 4.4 Which photos the globe shows

- **At first:** photos and videos taken in the 2 weeks before the user gives photo access.
- **After that:** everything new. These items stay on the globe and do not disappear after 2 weeks.
- **Older photos:** the user taps **Add older photos** and chooses a month, a year or their own dates. The app reads that period on the phone and adds the dots.
- Adding older photos uploads nothing. They are phone photos like any others.
- The app reads older photos only after the user asks for them.

### 4.5 After taking a new photo or video

1. The user takes it with the normal phone camera.
2. The next time they open Afterglobe, the app finds everything new since the last visit.
3. A **New** card appears, grouped by place: "Lviv, 14 new".
4. The user opens it, selects the ones they want, and taps **Keep**.
5. Each chosen item flies to its place on the globe, which lights up.
6. The upload runs while the user carries on.

During a trip, the new items also belong to that trip (section 4.12). The user does nothing extra for this.

Photos the user does not choose stay on the phone. They are not deleted, and the app does not keep asking about them. They appear as faint dots, unless the user has hidden phone photos.

### 4.6 Exploring the globe

- Spin and zoom from planet to country to city to street.
- All photos and videos with a location from the periods the user has added are on the map, chosen or not. Nearby items group into one cluster, and split apart as the user zooms in.
- A cluster of phone photos only is faint and shows the number of items.
- A cluster with at least one kept memory is lit, uses a kept memory as its cover, and shows both numbers: "126 items, 8 kept".
- Clusters of phone photos are made on the phone, so showing them needs no upload.
- Tapping a cluster opens the **place view**: kept memories first, then phone photos, unless they are hidden.
- The user can select phone photos in the place view and tap **Keep**, one by one or all at once.
- Before a large upload, the app shows the number of items and the estimated upload size, and asks the user to confirm.
- A filter shows everything, one year or one trip. Everything is the default. Section 4.12 says what a trip is.

### 4.7 Uploading

Keeping a photo or video uploads it by itself. There is no separate sync button. Nothing else from the phone's library is uploaded.

A setting turns automatic upload off. It is on by default. When it is off, kept memories stay on the phone until the user taps **Upload**. Memories that were kept before the first login are uploaded without asking.

| State | What the user sees |
|---|---|
| Waiting | On the globe straight away, with a small "waiting" icon |
| Preparing (videos above 1080p only) | "Preparing video" on the item |
| Uploading | Progress on the item |
| Saved | No icon. The memory is safe in the account. |
| Failed | A clear message and a **Try again** button |

**Quality**

- Photos are saved in original quality.
- Videos above 1080p are reduced to 1080p on the phone before upload, so uploads are smaller too. Videos at 1080p or below keep their resolution.
- The reduced video keeps its sound, date, location and orientation.
- The original video on the phone is never changed.
- The first time a user keeps a video above 1080p, the app says: "We save videos in 1080p. Your original stays on your phone." The same information is in settings.

**Reliability**

- Uploads use Wi-Fi only by default. The user can allow mobile data.
- Interrupted uploads continue later without starting again. After 7 days without progress, a file starts again.
- The app never says "Saved" until the server has confirmed the complete upload.
- Until then, the app warns that deleting the original from the phone would lose the memory.

### 4.8 Removing and correcting

- **Remove from globe** deletes our server copy. The original on the phone is never touched. If the original is no longer on the phone, the app warns that this is the only copy.
- The app never deletes photos from the phone's library.
- The user can move a kept memory to the right place on the map. This changes it only in Afterglobe.
- Deleting a trip never deletes photos, and never takes anything off the globe (section 4.12).
- **Logging out** takes the account's memories, trips and hidden areas off the phone. They stay in the account and come back at the next login. If something is not uploaded yet, the app warns first.
- Deleting the account deletes all kept memories, trips and hidden areas from our servers.

### 4.9 Special cases

| Case | What happens |
|---|---|
| No location in the photo | It goes to **Unplaced**. The user can drop it on the map, then keep it. |
| No photos with a location in the last 2 weeks | The globe says so and offers **Add older photos**. If there are recent photos without a location, it also links to **Unplaced**. |
| User gives access to selected photos only | The app works with all of those photos, whatever their date, and offers a button to add more. It does not offer the period from onboarding screen 8. |
| User refuses photo access | The globe opens empty and explains how to turn access on. Kept memories still show. |
| Original is stored in iCloud, not on the phone | The app downloads it first, then uploads it. The user sees that this takes longer. |
| Photo is only in Google Photos, not on the phone (Android) | It does not appear on the globe. The app explains why. |
| Same photo kept twice | It is saved once |
| No internet | Phone photos and saved previews still show. Uploads wait. |
| No internet at first launch | The welcome screen says a connection is needed to create an account or log in. |
| Screenshots | Left out of New and the globe. On Android the app recognises them by their folder, so a few may still appear. |

### 4.10 Upload limits

Limits apply only to kept memories. There is no limit on how many phone photos the map can show, because they are not uploaded.

| | Limit per user in the first version |
|---|---|
| Photos | 500 |
| Videos | 50 |
| Length of one video | 1 minute |
| Size of one file | 100 MB for a photo, 200 MB for a video |

These limits are agreed for the first version. At roughly 3 MB per photo and 60–130 MB per minute of 1080p video, a full account uses about 5–8 GB. Check this with real files in the technical trial.

- The app shows what is used, for example "120 of 500 photos, 8 of 50 videos".
- If the user selects more than they have left, the app says how many can be kept and lets them change the selection.
- Items waiting to upload count towards the limit. Removing a kept memory frees its place.
- A video longer than 1 minute stays on the map as a phone video. The app explains why it cannot be kept.
- Our servers check the limits too, not only the app.

### 4.11 Web version

The user logs in on a computer and sees their globe on a big screen.

- It shows **only kept memories stored on our servers**. Phone photos never appear, because we do not have them.
- It has the same globe, clusters, place view and filter as the app. A trip shows only its kept memories.
- It is view-only at first. Keeping, moving and removing memories happens in the app.
- A memory appears after its upload is finished.
- It is private and needs a login. Hidden areas are hidden here too.
- Later, users can also share from here. How sharing works is not decided yet (section 12). Until then, only the user sees their globe.
- If the account has no kept memories, the page explains how to add them from the phone.
- Some browsers cannot show iPhone's HEIC photos, so the phone also uploads a smaller copy that every browser can open.

### 4.12 Trips

A trip is a name and a period of time. Everything the user takes in that period belongs to the trip.

**The main rules**

- The user starts a trip. Until they end it, all new photos and videos belong to it.
- Photos from a trip show on the globe like all others. A trip changes nothing there by itself.
- When the user wants, they see only one trip: on the globe, or as a list of everything in it.
- Only one trip can be active at a time, and a photo belongs to one trip at most. Trips cannot overlap.

**What belongs to a trip**

- The date a photo was taken decides, not the date the app found it. The user does not need to open the app during the trip.
- Phone photos and kept memories both belong. Being in a trip does not keep a photo, upload it or use up the limits.
- Photos without a location belong too. They are in the trip's list, and on the globe once the user places them.
- The user can put any photo in a trip, move it to another trip or take it out. This choice wins over the date, also when the days of the trip change later.
- A photo without a date joins a trip only when the user adds it.

**Starting**

1. The user taps the filter on the globe, or opens **Trips** in Memories, and taps **Start a trip**.
2. They can type a name. Without one, the trip is named after its first day, for example "Trip from 24 December 2026".
3. It starts now. If they forgot to start it, they choose an earlier first day, and photos from then on join.
4. If they also choose a last day, it is a finished trip from the past.

If some of those days are not on the globe yet, the app says so and offers to add those photos, as with Add older photos.

**During a trip**

- The globe shows the name of the active trip at the top. Tapping it opens the trip.
- If another trip is active when the user starts one, the app asks to end that one first.
- After 2 weeks, the app asks on the globe whether the trip is still going on: **End trip** or **Still travelling**. It asks again every 2 weeks. It never ends a trip by itself, and sends no notifications.

**Ending**

- **End trip** ends it now. If the user forgot, they choose an earlier last day. Photos taken after it leave the trip, but stay where they are on the globe.
- The user can change the name and the days at any time, and can make the last trip active again if no other trip has started since.

**Seeing one trip**

- The filter on the globe has everything, the trips and the years. The user chooses one: a trip replaces a year, and a year replaces a trip.
- With a trip chosen, the globe turns to it and shows only its photos. Clusters, numbers, the place view and Unplaced follow the filter too.
- The filter button shows the name of the trip. The globe shows everything again when the user chooses that, or the next time the app opens.
- **Phone photos** still works. If it hides everything in the chosen trip, the globe says so and offers to show them.
- If a trip has no photos with a location, the globe says so and offers to place them.
- When the user keeps, places or moves something outside the chosen trip, the globe shows everything again, so they see the result.

**The trip itself**

- **Trips** is in Memories, next to Places and Dates. Each trip shows a cover, its dates, and how many items it has and how many are kept. The active one comes first.
- A trip opens as a list by day, with everything in it: kept memories, phone photos and photos without a location. It shows phone photos also when they are hidden on the globe.
- Photos open and are kept there in the same way as in the place view.
- From here the user can see the trip on the globe, place photos without a location, end the trip, change it or delete it.
- The viewer shows which trip a photo is in, and changes it there. Where the user can choose several photos to move, they can also choose a trip for them.

**Deleting**

Deleting a trip removes only the name and the period. The app asks first, and says that all photos stay. Kept memories stay kept.

**What we save**

- On the phone: the name, the first and last moment, and which photos the user added or took out by hand.
- In the account: every trip, with its name and its period, also when nothing in it is kept. So trips come back on a new phone and after logging out. Also which kept memories the user added or took out by hand. For photos that are not kept, this choice stays on the phone.
- We never upload how many phone photos a trip has, or anything about them.

**Special cases**

| Case | What happens |
|---|---|
| The chosen days overlap another trip | The app names that trip and asks for other days. |
| Some photos of a trip are in a hidden area | They do not show in the trip or its numbers, and the app does not say that some are missing. |
| A phone photo in a trip is deleted from the phone | It disappears from the trip. A kept memory stays. |
| Two phones without internet make trips on the same days | If both trips are active, the newer one ends the older one. If they still have the same days, the app asks the user to change one. |
| The user travels to another time zone | Nothing moves. A trip is saved as exact moments, not as dates. |
| A picture saved from a chat during the trip | It belongs to the trip if its date fits. The user can take it out. |
| The app can see only selected photos, or none | The trip shows what the app can see, and all kept memories. |
| A trip has no photos yet | Its list says that new photos will appear there. |

## 5. Main screens

1. **Welcome, onboarding and sign up:** the first screens of a new user, before photo access.
2. **Globe:** the home screen, with the New card, phone photos button, Add older photos, the filter for years and trips, and the name of the active trip.
3. **New:** recent photos and videos grouped by place, ready to select.
4. **Place view:** everything from one place.
5. **Viewer:** one photo or video in full screen, with Keep, Move and Remove, and the trip it is in.
6. **Unplaced:** items without a location.
7. **Memories:** what the user kept, by place or by date, and their trips.
8. **Trip:** everything from one trip, with a way to see it on the globe.
9. **Web globe:** kept memories only, view-only.

Settings and payments are standard and not described here.

## 6. The first version is ready when

- A new user can finish or skip the onboarding, and the globe opens at their newest photo with a location.
- A new user can create an account or log in before the app asks for photo access, and stays logged in after closing the app.
- A photo taken with the normal camera appears under New the next time the app opens.
- After photo access is given, photos with a location from the last 2 weeks appear as faint dots, and no place is lit until the user keeps something.
- Older photos appear only after the user adds them, and only from the period they choose. The period chosen in the onboarding is offered once after photo access.
- Hiding phone photos leaves only kept memories on the globe.
- Nothing about a photo the user did not choose is sent to our servers.
- A kept memory is still on the globe after the original is deleted, and after login on a new phone.
- The app works with both photos and videos.
- A 4K video is saved in 1080p with its sound, date and location, and the original on the phone is unchanged.
- Photos the user has not chosen show on the map in the right clusters, without being uploaded.
- A user cannot go over 500 photos or 50 videos, even with two phones on one account.
- After the user starts a trip, everything they take belongs to it until they end it, also without opening the app and also without a location.
- Trip photos show on the globe like all others. Choosing a trip in the filter leaves only that trip, and choosing everything brings the rest back.
- Changing, ending or deleting a trip never deletes a photo or takes a kept memory off the globe.
- The globe stays smooth after the user adds older photos, up to 20,000 phone photos and a full set of kept memories.

The web version is ready when it shows every saved memory from the account, and nothing that was not uploaded.

## 7. Privacy

A map of someone's photos can show where they live and who they spend time with.

- Of the photos and videos, only chosen items leave the phone.
- Kept memories are private. There is no public profile.
- The user can hide an area, such as home, from the globe. It is hidden in trips too.
- Trips and hidden areas are saved in the account, so they are the same on every phone. Of a trip, that is its name and days. Of a hidden area, it is its name, its size and where it is.
- After a login, the globe shows nothing until the hidden areas are on the phone.
- We could technically open what is in an account, also see where hidden areas are. The app says so, and never claims that only the user can.
- Uploaded files and locations are encrypted when sent and when stored.
- Everything is stored in the EU: accounts and data at Supabase, photo and video files at Cloudflare. [BACKEND.md](BACKEND.md) has the details.

## 8. Platform limits that shape the product

| Limit | Effect on the product |
|---|---|
| Apps cannot plug into the native camera. They can only read the photo library after a photo is saved. | New photos appear when the app is opened, not instantly. |
| iOS does not reliably tell a closed app about new photos. The app can ask what changed since it last ran. | Check for new photos on every open. |
| Apple requires an app to work without a login unless it has significant account-based features. | Explain in the review notes that kept memories are saved to the account, open on the web and come back on a new phone. This is a launch risk. If Apple refuses, ask for the account when the user first keeps a photo. |
| Apple requires an app that offers Google login to offer a privacy-friendly login as well, and an app with accounts to let users delete them in the app. | Offer Apple login next to Google, and keep account deletion in settings. |
| Apple asks apps to use the system photo picker where possible, instead of full photo access. | Explain in the review notes that the app finds new photos by itself and places them on the globe, which the picker cannot do. Also explain that older photos are read only when the user asks. Make the app work well with selected photos only. This is a launch risk. |
| Google Play allows broad photo access only when it is core to the app, and reviews it. | Prepare a clear case for review: finding new photos on every open and placing them on the globe. Reading only 2 weeks at first may lead Google to ask why the picker is not enough. This is a launch risk. |
| Android hides the location of photos and videos unless the app has a separate permission. | Ask for this permission together with photo access. Without it, photos and videos go to Unplaced. |
| Android's system photo picker removes location. From Android 17.1 an app can ask for it, and the user decides. | The picker cannot replace full access, because the globe would not fill by itself. It is a possible fallback if Google Play refuses broad access. |
| Android apps can read only what is on the phone. Google Photos no longer lets other apps read a user's full library. | Photos that are only in Google Photos do not appear, and the app explains why. |
| Location is missing if it was turned off in the camera, and often from photos received in chat apps. | Unplaced is part of the first version. |

## 9. How it stands out

**A photo map alone is not unique.** Apps such as TripRevue, MileAway and PhotoMapped already put library photos on a map, and Apple Photos and Google Photos include browsing by location.

Afterglobe's difference is **choice**: the user lights up the globe with the moments they pick, and those stay safe even if the phone is lost. This is a smaller advantage than a completely new feature, so the design and feel of the globe matter a lot. Test the main competitors by hand before building.

## 10. Release plan

| Step | Contents |
|---|---|
| **Technical trial** | Read locations from photos and videos on real iOS and Android phones. Test globe speed with a large library. Test how long it takes to reduce a 4K video on an older phone, and how much battery it uses. |
| **First version** | The mobile app: sections 4.1 to 4.10, and Trips in section 4.12 |
| **Beta** | The app's owner and their friends use the first version |
| **Public launch** | The first version for everyone, after the beta |
| **Web version and sharing** | Section 4.11, later, once uploads from the app work reliably |
| **Decide next** | Use feedback from the beta and the first version to choose what comes after it |

**Not in scope:** trip films, starting trips automatically, recognising what is in a photo, location notifications, social feed, photo editing, uploading from the web. Sharing a trip or a globe is not in the first version. It comes later, with the web version.

## 11. How to measure success

These targets are starting assumptions, not benchmarks. Adjust them after the first beta.

| Measure | Starting target |
|---|---|
| New users who reach the last onboarding screen without skipping | 70% |
| New users who finish sign up | 70% |
| Signed-up users who give photo access | 70% |
| New users with a recent photo that has a location, who see their first dots within 10 seconds of giving access | 90% |
| New users who keep at least one memory on the first day | 60% |
| Active users who keep something new each month | 40% |
| Users who return after 30 days | 20% |
| Uploads that finish without the user trying again | 99% |

## 12. Open questions

1. **What happens when a user reaches the limit?** Suggestion: in the first version, they remove something to make space. A paid plan with higher limits can come later.
2. **Should web users be able to manage memories, not only view them?** Suggestion: decide after the first web version.
3. **Should the app notice a trip by itself and offer to start it?** Suggestion: not in the first version. Many photos have no location, so it would often be wrong.
4. **Do the suggested details of Trips feel right in use?** These are one trip at a time, one trip per photo, the date taken as the rule, and the question after 2 weeks. Suggestion: try them on a real trip first.
5. **How does sharing on the web work?** What can be shared, and who can open it? BACKEND.md, section 12, has a first suggestion. Decide before building it.

**Decided:** users create an account or log in at first launch, before photo access. Phone photos from the last 2 weeks show on the globe as soon as access is given, and the user can add older ones. Photos are saved in original quality, and videos in up to 1080p. Each user can upload up to 500 photos and 50 videos, with each video up to 1 minute long. The web version shows only media stored on our servers. The user starts a trip, and all new photos and videos belong to it. They show on the globe as usual, and the user can choose to see only one trip. Keeping a photo or video uploads it by itself, and a setting turns this off. Trips and hidden areas are saved in the account. Logging out takes everything from the account off the phone. Email login uses only a 6-digit code. Accounts and data are at Supabase and files at Cloudflare, both in the EU. The app's owner and their friends test first, then comes the public launch. The web version and sharing are built later.

## Sources

- [Apple: iPhone User Guide, browse photos by location](https://support.apple.com/en-ke/guide/iphone/browse-photos-by-location-iph390138909/17.0/ios/17.0)
- [TechRadar: Google Photos map view](https://www.techradar.com/news/google-photos-gets-a-map-view-as-part-of-a-redesign-and-theres-more)
- [TripRevue](https://apps.apple.com/app/id6767074862), [MileAway](https://apps.apple.com/app/id6747950534) and [PhotoMapped](https://apps.apple.com/us/app/-/id6759308367) on the App Store
- [Apple: App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), sections 4.8, 5.1.1(iii) and 5.1.1(v)
- [Google Play: Photo and Video Permissions policy](https://support.google.com/googleplay/android-developer/answer/14115180)
- [Apple: Observing changes in the photo library](https://developer.apple.com/documentation/photokit/observing-changes-in-the-photo-library.md)
- [Apple: Photo library privacy and limited access](https://developer.apple.com/documentation/photokit/delivering-an-enhanced-privacy-experience-in-your-photos-app.md)
- [CommonsWare: Android photo location redaction](https://commonsware.com/Q/pages/chap-location-002)
- [Google issue tracker: photo picker removes location](https://issuetracker.google.com/issues/243294058)
- [Android: asking the photo picker for location](https://developer.android.com/reference/android/provider/MediaStore)
- [Google Photos: API changes](https://developers.google.com/photos/support/updates)
- [Photo access investigation](PHOTO-ACCESS-INVESTIGATION.md), with test results and more sources

The native camera limit, the iCloud behaviour, the file sizes, browser support for HEIC and the missing location in chat photos come from general platform knowledge and were not checked against current documentation. Confirm them in the technical trial.
