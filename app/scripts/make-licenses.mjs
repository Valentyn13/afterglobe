// Makes src/data/licenses.json: the open-source software that is really inside the app, with its licenses.
// Run it again after adding, removing or updating a package. It needs `pod install` and one Android build before:
//   node scripts/make-licenses.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.chdir(new URL('..', import.meta.url).pathname);
const work = mkdtempSync(join(tmpdir(), 'licenses-'));
const run = (command, args, options) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'], ...options });
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));

const texts = [];
/** Many packages have the same text, so each text is saved once. */
const textId = text => {
  const clean = text.replace(/\r/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&copy;/g, '©').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  return texts.includes(clean) ? texts.indexOf(clean) : texts.push(clean) - 1;
};
/** `on` is empty when it is in the app on both systems. */
const list = new Map();
const add = (name, license, { text, url, on } = {}) => {
  const id = `${name} ${on ?? ''}`;
  if (!list.has(id)) list.set(id, { name, license, text: text && textId(text), url, on });
};

// Fonts.
for (const [file, name] of [['Inter', 'Inter'], ['SchibstedGrotesk', 'Schibsted Grotesk']]) add(name, 'SIL Open Font License 1.1', { text: read(`assets/native/fonts/${file}-LICENSE.txt`) });

// JavaScript: every package that has a file in the finished app.
const sources = map => (map.sections ? map.sections.flatMap(section => sources(section.map)) : map.sources);
const folders = new Set();
for (const platform of ['ios', 'android']) {
  const map = join(work, `${platform}.map`);
  run('npx', ['react-native', 'bundle', '--platform', platform, '--dev', 'false', '--entry-file', 'index.js', '--bundle-output', join(work, `${platform}.js`), '--sourcemap-output', map]);
  for (const source of sources(json(map))) {
    const folder = source?.match(/node_modules\/.*node_modules\/(?:@[^/]+\/)?[^/]+|node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
    if (folder) folders.add(folder);
  }
}
const licenseIn = folder => {
  const file = readdirSync(folder).find(name => /^licen[sc]e(\.|$)/i.test(name));
  return file && read(join(folder, file));
};
const REACT_NATIVE = licenseIn('node_modules/react-native');
for (const folder of folders) {
  const { name, license, repository } = json(join(folder, 'package.json'));
  // The parts of React Native have no license file of their own.
  const text = licenseIn(folder) ?? (name.startsWith('@react-native/') ? REACT_NATIVE : undefined);
  add(name, `${license} License`, { text, url: text ? undefined : (repository?.url ?? repository)?.replace(/^git\+|\.git$/g, '') });
}

// iPhone: what CocoaPods put in the app. Its own names for the packages above are left out.
const pods = 'ios/Pods/Target Support Files/Pods-Afterglobe/Pods-Afterglobe-acknowledgements.plist';
const podTexts = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', pods], { maxBuffer: 2 ** 26 }).toString()).PreferenceSpecifiers.filter(pod => pod.License);
const podText = name => podTexts.find(pod => pod.Title === name).FooterText;
// The texts of Mapbox also name the software inside it. The Android packages have no text, so there it is the one of the iPhone version, with a link to their own.
for (const on of ['ios', 'android']) {
  const url = on === 'android' ? 'https://github.com/mapbox/mapbox-maps-android/blob/main/LICENSE.md' : undefined;
  add('Mapbox Maps SDK', 'Mapbox Terms of Service', { text: podText('MapboxMaps'), url, on });
  add('Mapbox Common SDK', 'Mapbox Terms of Service', { text: podText('MapboxCommon'), url, on });
}
add('hermes-engine', 'MIT License', { text: podText('hermes-engine') });
const known = /^(Expo|React$|RN|Mapbox|hermes|rnmapbox|react-native)/;
for (const { Title, License, FooterText } of podTexts) if (!known.test(Title)) add(Title, `${License} License`, { text: FooterText, on: 'ios' });

// Inside React Native. Its package calls all of them MIT, which is wrong, so the licenses come from their files.
const headers = 'ios/Pods/ReactNativeDependencies/Headers/';
const comment = file => read(headers + file).match(/^\s*(?:\/\*[\s\S]*?\*\/|(?:\/\/.*\n|\n)+)/)[0].replace(/^\s*(\/\/|\/\*+|\*\/|\*(?= |$))( |-+\/\/)?/gm, '');
const LICENSES = [[/Apache License, Version 2/, 'Apache License 2.0'], [/Boost Software License, Version 1/, 'Boost Software License 1.0'], [/Redistribution and use in source|BSD-style/, 'BSD License'], [/Permission is hereby granted, free of charge/, 'MIT License']];
for (const [name, file, on] of [['Folly', 'folly/Range.h'], ['Boost', 'boost/config.hpp'], ['glog', 'glog/logging.h'], ['double-conversion', 'double-conversion/double-conversion.h'], ['fmt', 'fmt/format.h'], ['SocketRocket', 'SocketRocket/SRWebSocket.h', 'ios']]) {
  const text = comment(file);
  add(name, LICENSES.find(([words]) => words.test(text))[1], { text, on });
}
add('fast_float', 'MIT License', { url: 'https://github.com/fastfloat/fast_float' });

// Android: what Gradle put in the app, one line for each group of packages.
const gradle = join(work, 'android.json');
run('./gradlew', ['-q', '-I', '../scripts/licenses.gradle', ':app:writeLicenses', `-DlicensesTo=${gradle}`], { cwd: 'android' });
const APACHE = Object.values(podTexts).map(pod => pod.FooterText.match(/^ *Apache License\n[\s\S]*?END OF TERMS AND CONDITIONS/m)?.[0]).find(Boolean);
const missing = [];
for (const { group, name, licenses } of json(gradle)) {
  // Already in the list, under the name of the JavaScript package or of Mapbox.
  if (/^(com\.facebook\.(react|hermes)|expo\.|host\.exp|com\.mapbox\.(?!mapboxsdk))/.test(group)) continue;
  if (!licenses.length) missing.push(`${group}:${name}`);
  for (const { name: license, url } of licenses) {
    const apache = /apache/i.test(license);
    const title = apache ? 'Apache License 2.0' : license.replace(/^The /, '').replace(/^(MIT|BSD)( license)?$/i, (_, kind) => `${kind.toUpperCase()} License`);
    add(group.startsWith('androidx.') ? 'AndroidX' : group, title, { on: 'android', ...(apache ? { text: APACHE } : { url }) });
  }
}
rmSync(work, { recursive: true });

const packages = [...list.values()].sort((a, b) => a.name.replace(/^@/, '').localeCompare(b.name.replace(/^@/, ''), 'en', { sensitivity: 'base' }));
const incomplete = packages.filter(({ text, url, license }) => (text == null && !url) || /undefined/.test(license)).map(({ name }) => name);
if (missing.length || incomplete.length || !existsSync(pods)) throw new Error(`No license found for ${[...missing, ...incomplete].join(', ')}`);
writeFileSync('src/data/licenses.json', JSON.stringify({ packages, texts }));
console.log(`${packages.length} packages, ${texts.length} texts, ${Math.round(read('src/data/licenses.json').length / 1000)} kB`);
