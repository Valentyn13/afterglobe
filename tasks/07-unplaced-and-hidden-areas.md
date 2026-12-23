# Task 7. Unplaced and hidden areas

**Goal:** photos without a place can be put on the map, and private places can be hidden.

Read PRD sections 4.8, 4.9 and 7. **Neither has a design.** Build a first version and show the user.

## Unplaced

Important here: on the user's own phone, almost every photo has no place.

- A list grouped by day, because photos from one day usually belong together.
- Select one, several or a whole day, then **Place on the map**.
- On the map: move the map under a fixed pin, or search a town by name in the list from task 3. The search works without internet and sends nothing.
- Suggest a likely place first when other photos from the same day have one. The user always confirms. Never place a photo automatically.
- The chosen place is saved only in Afterglobe. The photo file is not changed.
- After placing, offer to keep them.
- The user can change the place later.
- Which photos: the same periods as the globe. Not screenshots.
- Must work well with hundreds of items.

`photos/globe/map-unplaced.jpg` is a map picture that was made for this screen's design. The real screen should use the real map.

## Hidden areas

- Settings and Profile both open the list, with a count.
- Add one: choose the center on the map, the size (for example 200 m to 5 km) and a name such as "Home".
- Photos inside do not appear on the globe, in New, in Memories or in place views. They are not deleted.
- Say clearly that hiding applies only inside Afterglobe.
- The user can change or remove an area, and the photos come back.
- Filter before photos reach the map, not only by hiding dots. Counts must not reveal hidden photos.

## Done when

- 300 unplaced photos can be placed in a few steps.
- After an area is added, no screen or count shows its photos, including covers and the "New" count.
- Tests cover an area across the date line and near the poles.
