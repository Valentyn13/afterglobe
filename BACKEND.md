# Afterglobe: backend plan

| | |
|---|---|
| **Status** | First plan. Nothing is built, and no accounts are created. |
| **Date** | 24 December 2026 |
| **Goes with** | [PRD.md](PRD.md) says how the app behaves. This file says how the backend works, and in which order we build it. |

## 1. In short

The app gets accounts, and what a user keeps is saved online. If they lose their phone, they log in on a new one and their globe comes back.

- **Supabase** does the login and stores the data: places, dates and trips.
- **Cloudflare R2** stores the photo and video files.
- We have **no server of our own**. A few small functions at Supabase do the checks.
- Only what the user keeps is uploaded. Nothing about other photos goes to our backend.

## 2. What is decided

**Decided by the app's owner on 24 December 2026**

| Topic | Decision |
|---|---|
| First users | The app's owner and their friends (beta). Then a public launch, maybe with a lot of users. |
| Services | Supabase for accounts and data, Cloudflare for files |
| Where it is stored | In the EU |
| What is uploaded | Only what the user keeps, never the whole library |
| When it is uploaded | Keeping a photo uploads it by itself. There is no separate sync button. |
| Sharing and the web version | Built later. The web version is also for sharing. |

**Suggested, not decided yet.** The rest of this plan uses these. Each one can still change.

| # | Topic | Suggestion |
|---|---|---|
| S1 | Own server | None, until a feature really needs one |
| S2 | Memories kept before the first login | The app asks once: "You have 24 memories on this phone. Save them to your account?" |
| S3 | Turning automatic upload off | A setting. Kept photos then stay on the phone until the user taps **Upload**. |
| S4 | Hidden areas | Saved in the account. Otherwise photos taken at home would show again on a new phone. But it means our database knows where the hidden area is. |
| S5 | Logging out | The account's memories leave the phone and stay in the account. If something is not uploaded yet, the app warns first. |
| S6 | Photos that are only in Google Photos | Not in the beta. Help already explains how to download them first. |

## 3. Who does what

| Part | Work |
|---|---|
| **Phone** | Makes videos smaller (1080p), makes a small copy of every item, and sends the files straight to Cloudflare |
| **Supabase login** | Email with a 6-digit code, Apple, Google |
| **Supabase database** | Knows what each user has kept. Its rules let a user see only their own data. |
| **Our functions** | Short checks: start an upload, finish an upload, give a link to a file, remove, delete the account |
| **Cloudflare R2** | Keeps the files. Nobody outside can open them without a temporary link from us. |
| **Mail service** | Sends the login codes. Supabase's own mail is only for tests: 2 emails an hour, and only to the team. |

Files never pass through our functions. This keeps the functions fast and cheap. A function has about 2 seconds of computing time, so heavy work such as converting videos is not possible there.

The functions should run in Frankfurt, next to the database. By default they run close to the user, which can be outside the EU.

## 4. How an upload works

1. The user taps **Keep**. The memory is on the globe at once, marked "waiting".
2. When Wi-Fi is available, or mobile data if the user allowed it, the phone prepares the files: the original photo or the 1080p video, and a small copy.
3. The phone asks our function to start. The function checks the login, the limits and the file size, and **reserves a place** in the account. It returns temporary upload addresses.
4. The phone sends the files straight to Cloudflare. Large files go in pieces, so an interrupted upload continues with the missing pieces.
5. The phone says that it is finished. The function checks at Cloudflare that both files are complete.
6. Only now does the app treat the memory as saved, and the "waiting" icon disappears.

**The small copy** is a JPEG with a long side of about 1600 px. The app already makes one for each kept item. A new phone shows the globe with these copies and downloads an original only when it is needed. Every browser can open them, so the web version can use them later.

**When something goes wrong**

| Case | What happens |
|---|---|
| The internet stops | The upload continues later. Cloudflare keeps unfinished pieces for 7 days. After that, this file starts again. |
| The app is closed | The upload should continue in the background. **Not tested yet.** This is step 1 in section 10. |
| The original is only in iCloud | The phone downloads it first |
| The original is gone from the phone | Only the small copy can be uploaded. The app says so before it uploads. |
| The account became full on another phone | The function refuses. The memory stays on this phone, and the app explains why. |
| The user removes it while it uploads | The upload stops, and the pieces are deleted |
| An upload never finishes | Its reserved place becomes free after 7 days. The phone can ask for a new one. |

## 5. What we store

**In the database (Supabase)**

| Table | What is in it |
|---|---|
| **Users** | Made by Supabase: the email address, and whether they use Apple or Google |
| **Memories** | Photo or video, date taken, size, length, the place in the file, the place the user chose, the trip, the file's fingerprint, whether the upload is finished, when it last changed |
| **Trips** | Name, start, end. Only trips with at least one kept memory. |
| **Hidden areas** | Name, middle and size (S4) |

**At Cloudflare:** two files for each memory, the original and the small copy. File names are random and say nothing about the user, date or place.

**Not on our backend:** photos that are not kept, trips with nothing kept, the periods the user added, the onboarding answers and the settings.

**The fingerprint** is a short code calculated from the original file. The same file always gives the same code. This is how a photo kept on two phones is saved only once. It works only if both phones have exactly the same file.

### What changes in the app's own database

Today the app numbers its items 1, 2, 3 on each phone. Two phones would give the same number to different photos. So a new version of the app's database adds:

- An id for each kept memory and trip that is the same on every phone.
- The fingerprint, the upload state, and when the item last changed.
- Which account the memory belongs to.

Trips use numbers like this too. Nothing needs to change there yet: the same update can add the new ids later.

## 6. Limits

500 photos and 50 videos per account, and 1 minute per video, as in the PRD.

- The database counts and reserves places in one step. Two phones cannot use the same last place.
- Items that are waiting count too. Removing one frees its place.
- **The server cannot easily check the length of a video.** It gets the length from the phone. It can check the real file size, so we also set a largest size. Suggestion: 200 MB per video and 100 MB per photo. Test this with real files.

## 7. Removing and deleting

| The user | What happens |
|---|---|
| **Removes a memory** | It disappears from the account at once, and a function deletes both files. If that fails, it tries again. The photo on the phone is never touched. |
| **Logs out** | See S5 |
| **Deletes the account** | Files, memories, trips, hidden areas and the login are deleted. Apple logins are also cancelled at Apple, which Apple asks for. |

On the $25 plan, Supabase keeps daily copies of the database for 7 days, so deleted places and dates can stay in those copies for up to 7 days. The privacy policy must say this.

## 8. Two phones, one account

- Both phones show all kept memories.
- Moving, removing or changing something on one phone shows on the other the next time it is open with internet.
- If both change the same thing, the last change wins. If one removes a memory, it stays removed.
- Phone photos stay separate. Each phone shows its own.
- Trips cannot overlap. If two phones without internet start trips on the same days, the app asks the user which days are right.

## 9. Privacy and safety

- Files and data are encrypted when they are sent and when they are stored.
- **We could technically open a user's photos.** The services encrypt them, but the user does not hold the only key. The privacy policy must be honest about this, and the app must never claim that only the user can open them.
- Links to files are temporary and work only for a short time.
- Supabase and Cloudflare are American companies. The data is in the EU, but US law can still apply to them.
- **The code repository is public.** Secret keys stay in Supabase's settings and never go into the code, the app or this file.
- Tests use example photos, never real ones from users.

## 10. Build order

| # | Step | Done when |
|---|---|---|
| 1 | **Upload test.** A small test on a real iPhone and a real Android phone, before anything else. It is the biggest risk. | A 1-minute 1080p video arrives complete after the app was closed, the phone was locked and the internet stopped in between |
| 2 | **Accounts.** Sign up, log in, log out, delete the account | All three ways to log in work on both platforms. The user stays logged in. Deleting the account removes everything, except in the daily copies (section 7). |
| 3 | **Uploads.** Sections 4, 6 and 7, and the question about older memories (S2) | "Saved" shows only when the files are complete. Two phones cannot go over the limits. Removing deletes the files. |
| 4 | **A new phone.** Section 8 | After login on an empty phone, all kept memories, trips and hidden areas are back |
| 5 | **Beta** with the owner and friends | Everyone can use it for a few weeks, and we know how much space people really use |
| 6 | **Before the public launch** | A second copy of the files in another place, a full privacy policy, a web page for deleting an account (Google Play asks for it), and a decision about a paid plan |
| Later | **Web version and sharing** | See section 12 |

Step 1 may show that uploads in the background work differently from this plan. Then section 4 changes before we build step 3.

## 11. Costs

Prices from 24 December 2026, without tax.

**Beta:** about $0 a month with the free plans, plus a web address for the emails. Supabase's free plan stops after a week without use and has no backups. **Change to the $25 plan before friends keep photos they care about.** Cloudflare gives 10 GB for free.

**After the launch, per month**

| Users | Supabase and Cloudflare |
|---|---|
| 1,000 | about $43 |
| 10,000 | about $210 |
| 50,000 | about $950 |
| 10,000 with a full account | about $1,320 |

- These are estimates. They use 1 GB for a normal user and 7 GB for a full account. The beta will show the real number.
- One normal user costs about 2 cents a month in storage, and a full account about 13 cents.
- Not included: a bigger database, the second copy of the files, and emails ($20 a month above 3,000 emails, with Resend as an example).
- Also needed: the Apple and Google developer accounts.

## 12. Later: web version and sharing

Not part of the first work. These points are only here so that we do not block them now:

- Uploading and sharing are two separate choices. What is uploaded stays private until the user shares it.
- Suggestion: the user shares one trip, one place or the whole globe with a secret link, and can turn it off.
- Hidden areas never show on a shared page.
- Original files contain the exact place. Shared pages must use copies without it. The small photo copies are made from the picture alone, so they should not contain it, but check this on both platforms. Videos would need such a copy.
- Some iPhone videos do not play in every browser. This is not solved yet.
- Pages that strangers can open need a way to report bad content.

## 13. What we need from the owner

Nobody creates these without the owner. The owner does the sign-up and any payment.

| When | What |
|---|---|
| Step 1 | A Cloudflare account with R2, which has a checkout step also for the free amount. A real iPhone, their own or from a friend. |
| Step 2 | A Supabase account with a project in Frankfurt, a web address, a mail service, and the Apple and Google developer accounts |
| Before friends use it | OK for the $25 plan |

Choose the EU when creating the storage at Cloudflare, and Frankfurt at Supabase. Supabase cannot change it later.

## 14. What changes in the PRD

PRD v8 has everything that the owner decided (section 2).

These parts are only suggestions, so they are **not in the PRD yet**:

- **HEIC photos (4.11):** the phone makes the copy that every browser can open, not the server.
- **Limits (4.10):** a largest file size is added, because the server cannot easily check the length of a video.
- **First login (4.2):** the question about memories that were kept before (S2).
- **Hidden areas, logging out and turning automatic upload off:** S3, S4 and S5.
- **Uploads (4.7):** the PRD says that interrupted uploads continue without starting again. With Cloudflare this is true for 7 days.
- **The app's texts:** [tasks/reference.md](tasks/reference.md) lists the texts that change back when there is an account. The app should say clearly that keeping uploads, because until now it said that photos stay on the phone.

## 15. Open questions

1. Are the suggestions S1 to S6 right?
2. Who has an iPhone for the upload test?
3. Will there be a paid plan? Suggestion: decide after the beta.

## Sources

Read on 24 December 2026.

- Supabase: [prices](https://supabase.com/pricing.md), [email codes](https://supabase.com/docs/guides/auth/auth-otp), [sending emails](https://supabase.com/docs/guides/auth/auth-smtp), [function limits](https://supabase.com/docs/guides/functions/limits), [where functions run](https://supabase.com/docs/guides/functions/regional-invocation), [backups](https://supabase.com/docs/guides/platform/backups), [regions](https://supabase.com/docs/guides/platform/regions)
- Cloudflare R2: [prices](https://developers.cloudflare.com/r2/pricing/) (they go up on 1 January 2027, and this plan uses the new ones), [uploads in pieces](https://developers.cloudflare.com/r2/objects/upload-objects/), [unfinished uploads](https://developers.cloudflare.com/r2/buckets/object-lifecycles/), [temporary links](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [EU storage](https://developers.cloudflare.com/r2/reference/data-location/), [encryption](https://developers.cloudflare.com/r2/reference/data-security/)
- [Apple: account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app) and [Google Play: account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Google Photos: what other apps can read](https://developers.google.com/photos/support/updates)
- [Resend: email prices](https://resend.com/pricing)
