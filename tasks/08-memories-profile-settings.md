# Task 8. Memories, Profile and Settings

**Goal:** the last two tabs, with everything in them working.

Designs: `12. Memories tab`, `13. Profile tab`, `14. Settings`. Skip `14b`, `14c`, and all `9` and `10` screens: they need an account.

## Memories

- "25 kept in 3 places", with a switch between **Places** and **Dates**.
- Places: a large cover, the town, "8 kept, May to June 2025". Opens the place view.
- Dates has no design. Suggested: groups by month, newest first, as a photo grid.
- Empty state for a user who has kept nothing, with a way to the globe.

## Profile

- Without an account there is no name or email. Suggested: leave that part out.
- **Kept memories:** "22 of 500" photos and "3 of 50" videos, with amber bars.
- Rows: Settings, Hidden areas, Help and support.
- Leave out "See your globe on a computer".

## Settings

| Group | Rows |
|---|---|
| Globe | Show phone photos (switch, the same setting as on the globe), Hidden areas, Photo access, Add older photos |
| About | Help and support, Privacy, Credits, version |

- **Photo access** shows the real state: all photos, selected photos, or off. It opens the phone's settings, or the picker for selected photos. Check it again when the user comes back.
- Leave out Account and Uploads.
- Add a way to clear temporary pictures only if they take noticeable space. It must never remove kept previews.

**Help:** short answers to the likely questions: why a photo is missing, why it has no place, photos that are only in Google Photos or iCloud, and what Keep does. There is no support address yet, so ask the user.

**Privacy:** a plain summary of what is true now. Photos and places stay on the phone. Mapbox receives requests for the map areas on the screen. This is not the legal privacy policy, which is needed before release.

**Credits, required by the licenses:**
- GeoNames, CC BY 4.0
- Solar System Scope, CC BY 4.0, for the city lights in the globe picture
- Mapbox and OpenStreetMap (also shown on the map itself)
- Fonts, under the SIL Open Font License
- Open-source libraries

Also list NASA and the photographers from [CREDITS.md](../photos/CREDITS.md) for the pictures you use.

## Done when

- Every row does something. There are no dead buttons.
- The phone photos switch and the globe button always agree.
- **Install it on the user's phone and let them try all four tabs.**
