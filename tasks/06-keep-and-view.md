# Task 6. New, Keep, Place view and viewer

**Goal:** the user finds new photos, looks at them, and keeps the ones they love.

Read PRD sections 4.5, 4.6, 4.8, 4.9 and 4.10. Design: `11. New tab`. **The place view, selecting and the viewer have no design.** Build a first version, show the user screenshots, and get their OK.

## New tab

- Shows what was added since the last visit, grouped by town and day: "Lviv, 14 from today".
- Big first photo, two smaller ones, and "+11".
- **Choose** opens the group for selecting.
- A row for photos without a place leads to Unplaced.
- "New" must not nag. Suggested rule: items stay new until the user has opened the tab and then starts the app again. The first 2 weeks from first launch are not "new".
- Empty state: nothing new, take a photo and come back.

## Selecting and keeping

- Tap to select, a clear way to select all, and a count: "Keep 5".
- Kept items turn amber, and their place lights up. The PRD asks for each one to fly to its place on the globe. Do a simple version first, and respect the reduced motion setting.
- Limits: 500 photos, 50 videos. If the user selects too many, say how many can still be kept, and let them change the selection.
- A video longer than 1 minute cannot be kept. Explain why.
- A photo without a place must be placed first (task 7).
- Write the preview file when keeping. If that fails, say so and offer to try again.

## Place view

- Opens from a group on the globe and from Memories.
- Town name, number of items and kept, dates.
- Kept memories first, then phone photos, unless they are hidden.
- Select and keep from here, one by one or all at once.
- Must scroll smoothly with thousands of items.

## Viewer

- Full screen, swipe between items, pinch to zoom, and video with sound.
- Place and date. Actions: **Keep**, or for kept memories **Move** and **Remove from globe**.
- **Remove from globe** never touches the photo on the phone. If the original is gone, warn that this preview is the only copy.
- **Move** opens the map to choose the right place. It changes only Afterglobe.
- States: loading from iCloud (iPhone), file cannot be opened, original deleted and only the preview is left.
- The app never deletes a photo from the phone. There must be no code that can.

## Done when

- Keep, close the app, open it: the memory is still there and lit.
- Delete the original on your emulator: the phone dot disappears, and the kept memory stays, with a clear note.
- Limits, long videos and repeated keeping behave as described, and have tests.
- **Install it on the user's phone and ask them to keep a few photos.**
