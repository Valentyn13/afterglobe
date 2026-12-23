# Task 5. First launch

**Goal:** a new user goes from the welcome screen to their own photos on the globe.

Read PRD sections 4.2 and 4.3. Designs: `5`, `5b`, `5d`, `1f` and `Onboarding 1` to `8`. Changed texts are in [reference.md](reference.md#text-that-changes-in-this-phase).

## Order

Welcome → onboarding 1 to 8 → photo access (5b) → the system's question → first photos appear (5d) → globe → offer older photos (1f).

Skip the account steps. The "no internet" welcome screen (5c) exists only because of the account, so leave it out.

## Onboarding

- **Skip** is on every screen and goes to photo access.
- Nothing is selected in advance. Continue works after a choice.
- Answers stay on the phone.
- The answer to screen 2 sets the example photos on 3, 6 and 7, and the sentence on 3: "Think of that beach."
- The answer to screen 3 appears on screen 7: "A beach, with my family".
- The answer to screen 5 changes the reply below it. **Only the reply for "I can't remember" is written.** Write the other three and show them to the user.
- Screen 6: keeping a photo turns it amber. It is an example, and never reaches the user's globe.

Example photos from `photos/`. The first row matches the designs. The others are suggestions:

| Answer | Photos |
|---|---|
| A beach | `portugal-cove`, `portugal-beach`, `portugal-sunset`, `lisbon-bridge` |
| An old street | `lviv-evening-street`, `lviv-street-day`, `lisbon-street-bica`, `rome-trastevere` |
| A big view | `rome-aerial`, `lisbon-view`, `lviv-aerial`, `lviv-hills` |
| A small café | `coffee-latte`, `coffee-table`, `lisbon-nata`, and one more |

Screen 1 uses `lisbon-tram-bloom`. The globe picture is `photos/globe/globe-phone.jpg`. Its city lights need a credit in the app (task 8). Make the pictures smaller before adding them to the app.

## Photo access

- Ask the system only after the user taps Continue on 5b. Request photos, videos and place access together.
- **All photos:** scan the last 14 days.
- **Selected photos:** show all of them. Do not offer the period from screen 8.
- **Refused:** go to the globe with state 1b.

## First photos and the offer

- Dots appear while the app is reading. The sheet "Only on your phone" explains the rule.
- After that, offer the period from screen 8 **once**: "Add your photos from last year?" One tap adds them. Do not show it after Skip, "Not now", or with selected photos.
- "Last year" is the previous calendar year. "This summer" is the most recent summer **where the user lives**: June to August in the north, December to February in the south. Do not ask for the phone's location to find out. Use the phone's region or time zone.

## Done when

- All paths work: full, Skip on each screen, all photos, selected photos, refused, and access changed later in the phone's settings.
- Closing the app in the middle and opening it again continues sensibly.
- A phone with no recent photos, or none with a place, gets state 1d and not an empty globe without an explanation.
- **Install it on the user's phone and let them go through it.** To repeat first launch without deleting the app, add a development option.
