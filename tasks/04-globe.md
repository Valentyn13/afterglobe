# Task 4. Globe

**Goal:** the home screen. The user sees their photos on a globe, zooms from the planet to a street, and adds older photos.

Read PRD sections 4.4, 4.6 and 4.9. Designs: `1. Globe`, `1b`, `1c`, `1d`, `1e`, `1g`, `1h`, `1i`. Start from `photo-test/GlobeScreen.tsx` and `globe.ts`.

## The map

- Mapbox style `mapbox://styles/mapbox/dark-v11` on a globe, with the atmosphere colors from the test app.
- The designs show the Earth at night with city lights. Mapbox's dark style does not look like that. **Build with the dark style first,** then show the user and ask whether they want the night look. It would need its own map images. **Decided on 24 December 2026: keep the dark map for now.**
- Open at the newest photo with a place. With no such photo, show the whole globe.
- Keep the blank-globe check from the test app. If it finds a blank globe, try leaving and re-entering the screen, and record it in a development log.

## Photos on the map

| | Look |
|---|---|
| Phone photos | Faint blue-grey circle with a number. A single photo is a small dot. |
| A place with kept memories | A 56 px rounded photo with an amber border, an amber count, and the town's name below |

- Groups split as the user zooms in. A group with at least one kept memory is lit and uses a kept photo as its cover.
- An idea for this, not tried: `clusterProperties` on Mapbox's `ShapeSource` can count kept memories inside each group, and also carry which one to use as the cover.
- Tapping a group opens the place view (task 6). The test app zooms in instead, so decide what feels right for very large groups, and show the user.
- Apply hidden areas (task 7) before the photos reach the map.

## Controls

- Top: "Afterglobe", "25 kept in 3 places" or "Nothing kept yet", and the Unplaced button with its count.
- **Phone photos:** hides or shows phone photos. The choice is remembered.
- **All years:** a menu with only the years that exist.
- **+ Older:** opens Add older photos.
- **New card:** "New in Lviv, 14 from today" with Choose. Shown only when there is something new.

## Add older photos

A bottom sheet with Year, Month and Dates.

- The button says what will be added: "Add 2025", "Add July 2025", "Add 10 to 18 May". It works only after a choice.
- No future dates. Show periods that are already added, and do not read them twice.
- While reading: "Placing your photos, 31 of 48". The user can close the sheet and keep using the globe.
- If nothing was found, or nothing had a place, say so clearly.
- With selected-photos access, offer "Add more photos" (the system picker) instead.

## States

| Design | When |
|---|---|
| 1b No photo access | Access refused. Kept memories still show. |
| 1c Some photos only | Selected-photos access |
| 1d Nothing to place yet | No photos with a place. Offer **Add older photos**, and **Place 6 photos** if some have no place. |
| 1e No internet | Phone photos still show |

## Done when

- 20,000 test dots stay smooth on the user's Samsung. The test app reached this, and the user confirmed it, but it had no photo thumbnails. Test with 500 kept memories too.
- 10 cold starts in a row show the globe on your emulator and on your iPhone simulator.
- Every state in the table looks right.
- **Install it on the user's phone and ask how it feels.** Their own photos will give only a few dots, so also include a hidden development option with test dots.
