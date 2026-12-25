# Afterglobe app

The iPhone and Android app. It is plain React Native 0.88 with a few Expo modules, and a Mapbox globe. What to build is in [../tasks](../tasks/README.md).

Run every command below from this `app` folder.

## Before the first build

1. Install the packages:

```bash
npm install
```

2. Create the file `mapbox-key.ts` in this folder, with your **public** Mapbox key from [account.mapbox.com](https://account.mapbox.com/access-tokens/). It starts with `pk.`.

```ts
export const MAPBOX_KEY = 'pk.your-key';
```

Git ignores this file. Never commit it, and never use a secret key (`sk.`), because the key ends up inside the built app.

3. Create the file `supabase-key.ts` next to it, with the address and the **publishable** key of the Supabase project. Both are in the project's settings, under **API Keys**. The key starts with `sb_publishable_`.

```ts
export const SUPABASE_URL = 'https://your-project.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_your-key';
```

Git ignores this file too. Never use the secret key (`sb_secret_`): with it, anyone who has the app could read every account.

4. For iPhone only:

```bash
cd ios && LANG=en_US.UTF-8 pod install
```

## Android phone

1. On the phone, turn on **Developer options**, then **USB debugging**.
2. Connect the phone with a cable and accept the question that appears on it.
3. Run:

```bash
npm run phone:android
```

This installs the app on every connected phone and open emulator. The app works without the computer after that.

## iPhone

1. Run `npm run ios:open`. It opens the project in Xcode.
2. In Xcode, open **Settings > Apple Accounts** and add your Apple ID. A free one is enough.
3. Select the **Afterglobe** project, then the target with the same name, then **Signing & Capabilities**. Choose your team.
4. Connect the iPhone and turn on **Settings > Privacy & Security > Developer Mode** on it.
5. Choose the iPhone at the top of the Xcode window and press Run.
6. If the iPhone says the developer is not trusted, allow it in **Settings > General > VPN & Device Management**.

With a free Apple ID the app stops opening after 7 days. Press Run again to renew it.

## Checks

```bash
npm test
npm run types
npm run lint
```

If a **development** build for iPhone fails to link, or the app stops at launch with "Symbol not found", the ready-made React files can still be the release ones. Run this, then build again. The build then swaps the files:

```bash
for d in React-Core-prebuilt hermes-engine ReactNativeDependencies; do printf Release > ios/Pods/$d/.last_build_configuration; done
```

The app must not ask for the phone's own location. The map package adds that permission, and `android/app/src/main/AndroidManifest.xml` removes it. Check the built Android app after adding a package.

## Texts that must stay true

- **Licenses.** The list under Settings, Credits is made from what is installed. After adding, removing or updating a package, build Android once and run `node scripts/make-licenses.mjs`.
- **Help and Privacy.** They describe the app as it is now. Read them again in `src/text.ts` when something changes in what is saved, sent or kept.

## Folders

| Path | What it is |
|---|---|
| `src/screens` | Screens |
| `src/components` | Parts that screens share: buttons, sheets, tab bar, photo tiles |
| `src/navigation` | Which screens exist and how they open |
| `src/globe` | The Mapbox globe: groups, pictures, movement, adding older photos, and the messages after the first launch |
| `src/data` | Saved settings, the login, the database, uploading kept memories, trips and hidden areas and bringing them back from the account, finding photos on the phone, town names, and what the screens show |
| `src/theme` | Colors, sizes and text styles |
| `src/text.ts` | Every text in the app |
| `src/dev` | Under Profile in development builds: example photos, a page with the counts in the database, and the page with all shared parts. Under Profile in every build, after tapping the version in Settings 7 times: 20,000 test photos, 500 test memories, the first launch again, and a log of how the globe started |
| `assets` | Fonts, example photos, and the amber background of the counts on the globe |
| `scripts` | Makes the list of towns from GeoNames |
| `testing` | A pretend phone, map, database and account for the tests. The pretend server for the login is in `__tests__/App.test.tsx` |
| `modules/photo-index` | Our own Swift and Kotlin code that reads the photo library, and prepares, sends and receives the files of kept memories |

The app icon is temporary.

## The server

The `supabase` folder at the top of the repository has the tables, the functions and the login settings. The files of kept memories are at Cloudflare R2, in a private bucket with the name `afterglobe`.

A new Supabase project also needs, outside the repository:

- The secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, under **Edge Functions**, **Secrets**.
- Its own address, so the database can call the function that deletes files: `select vault.create_secret('https://your-project.supabase.co', 'project_url');`

The tests run in a small Postgres on your computer and send nothing to Supabase:

```bash
cd ../supabase/tests && npm install && npm test
```
