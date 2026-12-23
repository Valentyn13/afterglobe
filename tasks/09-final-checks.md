# Task 9. Final checks

**Goal:** know what works, on which devices, and tell the user honestly.

Ask the user whether they have an iPhone, or can borrow one. No real iPhone has been tested so far, and it is the biggest open risk. A free Apple ID is enough. `photo-test/README.md` has the steps.

## Check

| Area | What to do |
|---|---|
| Globe | 10 cold starts on every device. Spin and zoom with 20,000 dots and 500 kept memories. |
| Photos | Take, delete and edit photos while the app is closed, then open it |
| Access | All, selected and refused. Change it in the phone's settings while the app is open. |
| Internet | Start in flight mode, and lose the connection during use |
| Large library | Scan at least 3,000 items. Watch memory while scrolling a large place. |
| Restarts | Close the app during a scan, while keeping, and during onboarding |
| Android | Back button everywhere, dark navigation area, both navigation styles |
| Accessibility | Screen reader on the main path, text at 130% and more, reduced motion |
| Privacy | Look at the app's network traffic on your emulator. Only Mapbox should be contacted, and no photo or its coordinates should be sent. |
| Permissions | The built Android app asks for photos, videos and internet, and not for the phone's own location |

PRD target to measure: the first dots appear within 10 seconds of giving access.

## Go through the PRD

Read section 6, "The first version is ready when". List which points are met, which wait for accounts and uploads, and which are not tested.

## Later, not now

Accounts, uploads with progress and retry, 1080p videos, the web version, the store listing, the legal privacy policy, a trademark check for the name, and store approval for photo access. The investigation explains why approval is a real risk, above all on Google Play.

## Done when

- The user has a short summary: what works, what was tested on which device, what was not, and what you recommend next.
- The status table in [README.md](README.md) is up to date.
- The work is in the GitHub repository, if the user has agreed to upload it, and the Mapbox key is not in it.
