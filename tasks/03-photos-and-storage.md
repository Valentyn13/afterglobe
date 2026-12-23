# Task 3. Photos and storage

**Goal:** the app knows which photos belong on the globe, remembers them, and finds new ones each time it opens.

Read PRD sections 4.1, 4.4, 4.5 and 4.9, and the photo traps in [reference.md](reference.md). Start from `photo-test/library.ts` and `photo-test/modules/photo-index`.

## Changes to the photo module (Swift and Kotlin)

What it has now is enough for a test, not for the app.

| Now | Needed |
|---|---|
| `scan` takes only a start date | A start **and end** date, for "add July 2025" |
| A scan cannot be stopped | Stop it when the user cancels or leaves |
| `thumbnail` returns a 180 px picture as text | Small pictures (about 400 px) and large ones (about 1600 px) as **files** in the app's cache. Pictures as text use too much memory in long lists. |
| Nothing to show in the viewer | Large photo, and a video the player can open. On iOS, originals in iCloud are downloaded first, with progress. |
| No preview copies | Write a preview file for a kept memory, and delete it again |
| `saveState` and `loadState` hold one text file | Replace them with the database |

Leave out `checkCloud` and `findLargeVideo`. Keep `reduceVideo` for the upload phase.

## The "last checked" marker: easy to get wrong

Each scan returns a marker (`token`) that means "I know everything up to now". `changesSince(token)` then returns what was added later.

**Scanning an older period must not replace the saved marker.** If it does, photos taken between the last check and that scan are never found. `photo-test` saves the marker after every scan, which is fine there and wrong here.

- First scan: save its marker.
- Older period: add the items, ignore the marker.
- Check for changes: save the new marker only after the changes are in the database.

## Which photos count

- First scan: the last 14 days before photo access was given. Save this start date.
- Everything added to the phone after that, even if the photo itself has an older date.
- Every older period the user adds.
- With selected-photos access: all selected photos, whatever their date.
- Never screenshots or screen recordings.

If the phone says the marker is no longer valid (`rescan: true`), scan again using these same rules. Do not fall back to the whole library.

## Database

Use SQLite. Suggested tables:

| Table | Holds |
|---|---|
| `items` | id, photo or video, date, size, length, place, whether it could be read, nearest town, "new" mark |
| `kept` | item id, when kept, corrected place, preview file, whether the original is gone |
| `periods` | Older periods the user added |
| `hidden_areas` | Center, radius, name |
| `settings` | Marker, first start date, show phone photos, onboarding answers, first launch finished |

- **Kept memories must survive a rescan.** On Android a photo's id can change when the system rebuilds its list. If a kept id disappears, look for the same photo by date, size and length before you mark the original as deleted.
- Keeping the same photo twice stores it once.
- Removing photo access hides phone photos, but does not delete kept memories.
- Plan for database changes from the first version.

## Place names

Photos have coordinates, not names. Find the nearest town on the phone, without internet, so no coordinates are sent anywhere.

- Source: [GeoNames](https://download.geonames.org/export/dump/), CC BY 4.0. It needs a credit in the app.
- Start with `cities15000.zip` (3.4 MB, about 25,000 towns). `cities5000` and `cities1000` have more villages, but a trip would split into many small groups.
- If the nearest town is far away, for example over 50 km, say "Near Lviv" or use the country.
- **Ask the user before downloading the file.** Include it in the app in a compact form.

## Tests to write

The marker rule, periods that overlap, rescans, selected photos, deleted photos, a kept memory whose original is gone, id changes, place names on both sides of the equator, Greenwich and the date line.

## Done when

- On your emulator: a first scan, a new photo, a deleted photo and an added month all give the right numbers after the app was fully closed.
- A photo taken **before** an older period is added, but not yet checked, is still found as new.
- 3,000 items do not freeze the screen, and the first dots appear before the scan ends.
- Nothing is read before the user gives access.
