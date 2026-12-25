# Afterglobe: backend plan

| | |
|---|---|
| **Status** | Built, and used by the app. Not tested on real phones yet. Section 14 says what is missing. |
| **Date** | 25 December 2026. The first plan is from 24 December. |
| **Goes with** | [PRD.md](PRD.md) says how the app behaves. This file says how the backend works, and what comes next. |

## 1. In short

The app gets accounts, and what a user keeps is saved online. If they lose their phone, they log in on a new one and their globe comes back.

- **Supabase** does the login and stores the data: places, dates, trips and hidden areas.
- **Cloudflare R2** stores the photo and video files.
- We have **no server of our own**. A few small functions at Supabase do the checks.
- Of the photos and videos, only what the user keeps is uploaded. Nothing about the others goes to our backend.

## 2. What is decided

**Decided by the app's owner on 24 and 25 December 2026**

| Topic | Decision |
|---|---|
| First users | The app's owner and their friends (beta). Then a public launch, maybe with a lot of users. |
| Services | Supabase for accounts and data, Cloudflare for files |
| Where it is stored | In the EU. Supabase is in Ireland. |
| Login with email | Only a 6-digit code, no password |
| What is uploaded | Only what the user keeps, never the whole library |
| When it is uploaded | Keeping a photo uploads it by itself. There is no separate sync button. |
| Turning automatic upload off | A setting, on by default. When it is off, kept memories stay on the phone until the user taps **Upload**. |
| Memories kept before the first login | They are uploaded without asking |
| Hidden areas | Saved in the account. Otherwise photos taken at home would show again on a new phone. It means our database knows where the hidden area is, and the Privacy page says so. |
| Trips | Saved in the account, also when nothing in them is kept |
| Logging out | The account's memories, trips and hidden areas leave the phone and stay in the account. If something is not uploaded yet, the app warns first. |
| Largest files | 100 MB per photo and 200 MB per video |
| Sharing and the web version | Built later. The web version is also for sharing. |

**Suggested, not decided yet**

| Topic | Suggestion |
|---|---|
| Own server | None, until a feature really needs one. It is built this way. |
| Photos that are only in Google Photos | Not in the beta. Help already explains how to download them first. |
| Paid plan for users | Decide after the beta |

## 3. Who does what

| Part | Work |
|---|---|
| **Phone** | Makes videos smaller (1080p), makes a small copy of every item, and sends the files straight to Cloudflare |
| **Supabase login** | Email with a 6-digit code. Apple and Google are not built yet. |
| **Supabase database** | Knows what each user has kept. Its rules let a user see only their own data. |
| **Our functions** | Short checks: start an upload, finish an upload, give links to files, delete files, delete the account |
| **Cloudflare R2** | Keeps the files. Nobody outside can open them without a temporary link from us. |
| **Mail service** | Resend sends the login codes. Without our own web address, it sends them only to the app's owner. |

Files never pass through our functions. This keeps the functions fast and cheap. A function has about 2 seconds of computing time, so heavy work such as converting videos is not possible there.

The app asks for the functions in Ireland, next to the database. By default they would run close to the user, which can be outside the EU.

## 4. How an upload works

1. The user taps **Keep**. The memory is on the globe at once, marked "waiting".
2. When Wi-Fi is available, or mobile data if the user allowed it, the phone prepares the files: the original photo or the 1080p video, and a small copy.
3. The phone asks our function to start. The function checks the login, the limits and the file size, and **reserves a place** in the account. It returns temporary upload addresses.
4. The phone sends the files straight to Cloudflare. Files above 10 MB go in pieces, so an interrupted upload continues with the missing pieces.
5. The phone says that it is finished. The function checks at Cloudflare that both files are complete.
6. Only now does the app treat the memory as saved, and the "waiting" icon disappears.

**The small copy** is a JPEG with a long side of about 1600 px. The app already makes one for each kept item. A new phone shows the globe with these copies and downloads an original only when it is needed. Every browser can open them, so the web version can use them later.

**When something goes wrong**

| Case | What happens |
|---|---|
| The internet stops | The upload continues later. Cloudflare keeps unfinished pieces for 7 days. After that, this file starts again. |
| The app is closed | The upload continues the next time the app is open. Uploading while the app is closed is **not built yet**. |
| The original is only in iCloud | The phone downloads it first |
| The original is gone from the phone | Only the small copy can be uploaded |
| The account became full on another phone | The function refuses. The memory stays on this phone, and the app explains why. |
| The user removes it while it uploads | The upload stops, and the pieces are deleted |
| An upload never finishes | Its reserved place becomes free after 7 days. The phone can ask for a new one. |

## 5. What we store

**In the database (Supabase)**

| Table | What is in it |
|---|---|
| **Users** | Made by Supabase: the email address and the times of the logins |
| **Memories** | Photo or video, date taken, size, length, the place in the file, the place the user chose, the trip, the file's fingerprint, whether the upload is finished, when it last changed. The place includes the name of the town. |
| **Trips** | Name, start and end of every trip |
| **Hidden areas** | Name, middle and size |

**At Cloudflare:** two files for each memory, the original and the small copy. File names are random and say nothing about the user, date or place.

**Not on our backend:** photos that are not kept and how many of them a trip has, the periods the user added, the onboarding answers and the settings.

If the user chooses a place or a trip by hand for a photo that is **not kept**, this choice is only on that phone. Logging out removes the choice of a trip.

**The fingerprint** is a short code calculated from the original file. The same file always gives the same code. This is how a photo kept on two phones is saved only once. It works only if both phones have exactly the same file.

### The app's own database

The app numbers its items 1, 2, 3 on each phone, so two phones give the same number to different photos. That is why each kept memory, trip and hidden area also has an id that is the same on every phone. The phone also remembers what the account does not know yet, and which account its memories belong to.

## 6. Limits

500 photos and 50 videos per account, and 1 minute per video, as in the PRD.

- The database counts and reserves places in one step. Two phones cannot use the same last place.
- Items that are waiting count too. Removing one frees its place.
- **The server cannot easily check the length of a video.** It gets the length from the phone. It can check the real file size, so there is also a largest size: 100 MB per photo and 200 MB per video. Test this with real files.

## 7. Removing and deleting

| The user | What happens |
|---|---|
| **Removes a memory** | It disappears from the account at once, and a function deletes both files. If that fails, it tries again every hour. Each file is deleted a second time after 2 days, because a late upload could still arrive. The photo on the phone is never touched. |
| **Logs out** | Memories, trips and hidden areas leave the phone and stay in the account. The app warns first if something is not uploaded. Photos on the phone are never touched. |
| **Logs in again** | Everything comes back. The globe shows nothing until the hidden areas are on the phone, so their photos never show for a moment. |
| **Deletes the account** | Files, memories, trips, hidden areas and the login are deleted. What is on the phone stays there. When there is a login with Apple, it must also be cancelled at Apple, which Apple asks for. |

On the $25 plan, Supabase keeps daily copies of the database for 7 days, so deleted places and dates can stay in those copies for up to 7 days. The privacy policy must say this.

## 8. Two phones, one account

- Both phones show all kept memories.
- Trips and hidden areas are the same on both.
- Moving, removing or changing something on one phone shows on the other the next time the app is opened there with internet.
- If both change the same thing, the last change wins. If one removes a memory, it stays removed.
- Phone photos stay separate. Each phone shows its own.
- Trips cannot overlap. If both phones have started a trip, the newer one ends the older one. If two trips still have the same days, the app asks the user to change one. Until then, only one of them is in the account.

## 9. Privacy and safety

- Files and data are encrypted when they are sent and when they are stored.
- **We could technically open a user's photos, and see where their hidden areas are.** The services encrypt the data, but the user does not hold the only key. The Privacy page in the app says this, the privacy policy must say it too, and the app must never claim that only the user can open them.
- Links to files are temporary: one to open a file works for an hour, and one to upload it for a day.
- Supabase and Cloudflare are American companies. The data is in the EU, but US law can still apply to them.
- **The code repository is public.** Secret keys stay in Supabase's settings and never go into the code, the app or this file.
- Tests use example photos, never real ones from users.

## 10. Build order

| # | Step | State |
|---|---|---|
| 1 | **Accounts:** sign up, log in and log out with an email code, delete the account | Done |
| 2 | **Uploads:** sections 4, 6 and 7 | Done, while the app is open |
| 3 | **A new phone:** section 8, with trips and hidden areas | Done |
| 4 | **Test on real phones.** A 1-minute 1080p video must arrive complete, also after the phone was locked and the internet stopped in between. | Next, when the owner says so. Until now, only a simulator and an emulator were used, with a made-up account. |
| 5 | **Beta** with the owner and friends. Before it: our own web address for the emails, and the $25 plan at Supabase. Everyone uses the app for a few weeks, and we see how much space people really use. | Open |
| 6 | **Before the public launch:** a second copy of the files in another place, a full privacy policy, a web page for deleting an account (Google Play asks for it), and a decision about a paid plan | Open |
| Later | **Web version and sharing:** section 12 | Open |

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
- Original files contain the exact place. Shared pages must use copies without it. The small photo copies are made from the picture alone, so they should not contain it, but check this on both platforms first. Videos would need such a copy.
- Some iPhone videos do not play in every browser. This is not solved yet.
- Pages that strangers can open need a way to report bad content.

## 13. What we need from the owner

Nobody creates these without the owner. The owner does the sign-up and any payment.

| What | When | State |
|---|---|---|
| Accounts at Supabase, Cloudflare (R2) and Resend | Before building | Done |
| Tests on a real iPhone and a real Android phone | Before the beta | Open |
| Our own web address for the emails | Before friends join. Until then, only the owner gets login codes. | Open |
| OK for the $25 plan at Supabase | Before friends keep photos they care about | Open |
| Apple and Google developer accounts | For login with Apple and Google, and for the app stores | Open |

The app also needs the file `app/supabase-key.ts` to be built. It is not in the repository. [app/README.md](app/README.md) says what goes in it.

## 14. What is not built yet

- **Uploading while the app is closed.** Now an upload continues the next time the app is open.
- **Login with Apple and Google.** The PRD has both (section 4.2).
- **The question before a large upload**, with the number of items and the size (PRD, section 4.6).
- **How long Supabase and Resend keep their own records** is not checked. The privacy policy needs it.

## 15. Open questions

1. Will there be a paid plan for users? Suggestion: decide after the beta.
2. Which way of sharing do we want? See section 12.

## Sources

Read on 24 December 2026.

- Supabase: [prices](https://supabase.com/pricing.md), [email codes](https://supabase.com/docs/guides/auth/auth-otp), [sending emails](https://supabase.com/docs/guides/auth/auth-smtp), [function limits](https://supabase.com/docs/guides/functions/limits), [where functions run](https://supabase.com/docs/guides/functions/regional-invocation), [backups](https://supabase.com/docs/guides/platform/backups), [regions](https://supabase.com/docs/guides/platform/regions)
- Cloudflare R2: [prices](https://developers.cloudflare.com/r2/pricing/) (they go up on 1 January 2027, and this plan uses the new ones), [uploads in pieces](https://developers.cloudflare.com/r2/objects/upload-objects/), [unfinished uploads](https://developers.cloudflare.com/r2/buckets/object-lifecycles/), [temporary links](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [EU storage](https://developers.cloudflare.com/r2/reference/data-location/), [encryption](https://developers.cloudflare.com/r2/reference/data-security/)
- [Apple: account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app) and [Google Play: account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Google Photos: what other apps can read](https://developers.google.com/photos/support/updates)
- [Resend: email prices](https://resend.com/pricing)
