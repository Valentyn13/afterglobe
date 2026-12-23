# Task 2. Look, shared parts and navigation

**Goal:** the app has its look, its shared parts, and empty screens the user can move between.

Designs: all of [designs/](../designs/). Colors, text sizes and shapes are in [reference.md](reference.md#look).

## Theme and parts

1. Put colors, text styles, spacing and radii in one theme file. No color values inside screens.
2. Add the Inter and Schibsted Grotesk fonts and their licenses.
3. Build the shared parts. Read exact sizes from the SVGs:
   - Buttons: white, quiet, amber ("Keep this one"), text only.
   - Answer row and answer photo, each normal and selected.
   - Glass back button, pill button with an icon, segmented control.
   - Card, floating sheet, bottom sheet with dimmed background, and settings group with rows for a value, an arrow, a switch and plain text.
   - Photo tile with states: normal, selected, kept (amber), video length, preview only.
   - Tab bar, including the count on New.
   - Empty state and error message.
4. Every part needs a pressed state, a label for screen readers, and must survive larger system text.

## Navigation

```
First launch    welcome → onboarding (1 to 8) → photo access → globe
Tabs            Globe · New · Memories · Profile
From anywhere   place/[id] → viewer
From Globe      Add older photos (bottom sheet) · year menu · Unplaced
From New        Unplaced · choose photos
From Unplaced   place on map
From Profile    Settings · Hidden areas · Help
From Settings   Hidden areas · Privacy · About
```

- The app remembers that first launch is finished, and then always opens on the globe.
- Android's back button and the iPhone swipe back work everywhere. Back on the globe leaves the app.
- **Keep the globe in place when the user changes tabs.** Loading it again takes time. Check that it still draws after coming back.

## Done when

- You can reach every screen in the list, even if it is still empty.
- The parts match the designs when you compare them side by side.
- Text at 130% size does not break the tab bar, buttons or sheets.
