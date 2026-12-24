type Entry = { name: string; isDirectory: () => boolean };
const { readdirSync, readFileSync } = require('fs') as { readdirSync: (folder: string, options: { withFileTypes: true }) => Entry[]; readFileSync: (file: string, as: 'utf8') => string };

// The tests run in the app's folder.
const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry => (entry.isDirectory() ? files(`${folder}/${entry.name}`) : `${folder}/${entry.name}`));
const code = [...files('src'), ...files('modules/photo-index/ios'), ...files('modules/photo-index/android/src'), 'android/app/src/main/AndroidManifest.xml', 'ios/Afterglobe/Info.plist'].filter(file => /\.(tsx?|swift|kt|xml|plist)$/.test(file));

/** Every way to add, change or delete something in the phone's photo library. */
const CHANGES = /performChanges|PHAsset(Change|Creation|Collection\w*)Request|deleteAssets?|removeAssets|createAsset|saveToLibrary|create(Delete|Trash|Write|Favorite)Request|contentResolver\s*\.\s*(delete|insert|update|openOutputStream)|UIImageWriteToSavedPhotosAlbum|NSPhotoLibraryAddUsageDescription/;

test('no code can change the photos on the phone', () => {
  expect(code.length).toBeGreaterThan(40);
  expect(code.filter(file => CHANGES.test(readFileSync(file, 'utf8')))).toEqual([]);
  // The photo package asks for this on old versions of Android.
  expect(readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')).toMatch(/WRITE_EXTERNAL_STORAGE" tools:node="remove"/);
});

test('clearing temporary pictures cannot reach the copies of kept memories', () => {
  const ios = readFileSync('modules/photo-index/ios/PhotoIndexModule.swift', 'utf8');
  const android = readFileSync('modules/photo-index/android/src/main/java/expo/modules/photoindex/PhotoIndexModule.kt', 'utf8');
  const part = (file: string, from: string, to: string) => file.slice(file.indexOf(from), file.indexOf(to, file.indexOf(from)));
  const clears = [part(ios, 'AsyncFunction("clearTemporary")', 'AsyncFunction("mapPicture")'), part(ios, 'func temporaryFiles()', '\n  }'), part(android, 'AsyncFunction("clearTemporary")', 'AsyncFunction("mapPicture")')];
  for (const clear of clears) expect(clear).toMatch(/temporaryFiles|pictures/i);
  expect(clears.join()).not.toMatch(/preview|filesDir|applicationSupport/i);
  // The copies are in a folder that the phone does not clear by itself.
  expect(ios).toMatch(/let previews = FileManager\.default\.urls\(for: \.applicationSupportDirectory/);
  expect(ios).toMatch(/let pictures = FileManager\.default\.urls\(for: \.cachesDirectory/);
  expect(android).toMatch(/previews get\(\) = File\(context\.filesDir, "previews"\)/);
  expect(android).toMatch(/pictures get\(\) = File\(context\.cacheDir, "pictures"\)/);
});
