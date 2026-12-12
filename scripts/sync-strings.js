#!/usr/bin/env node
/**
 * Copies the app's words from the API repo (vyntra/strings/<lang>/<area>.json) into src/strings/, byte for byte,
 * and writes src/strings/index.ts with each language's words and version.
 *
 *   npm run strings:sync                      # API repo at ~/Personal/vyntra
 *   npm run strings:sync -- <api repo path>
 *
 * The version must match the API's AppStringsService.read(): sha256 over, for each *.json file sorted by name,
 * `name + "\n" + bytes + "\n"`; first 12 hex characters. Then the app sends the version of the words it has built in,
 * and the API only sends words back when they changed.
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LANGUAGES = ['en', 'hi', 'kn', 'te'];
const TARGET = path.join(__dirname, '..', 'src', 'strings');

function jsonFiles(folder) {
  // Plain code-point order, like Python's sorted() in the API.
  return fs
    .readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The API's strings_version for one language folder. */
function stringsVersion(folder) {
  const hash = crypto.createHash('sha256');
  for (const name of jsonFiles(folder)) {
    hash.update(name);
    hash.update('\n');
    hash.update(fs.readFileSync(path.join(folder, name)));
    hash.update('\n');
  }
  return hash.digest('hex').slice(0, 12);
}

function sync(apiRepo) {
  const source = path.join(apiRepo, 'vyntra', 'strings');
  if (!fs.existsSync(path.join(source, 'en'))) throw new Error(`No strings in ${source}`);

  fs.rmSync(TARGET, { recursive: true, force: true });
  const imports = [];
  const entries = [];
  for (const lang of LANGUAGES) {
    fs.mkdirSync(path.join(TARGET, lang), { recursive: true });
    const names = jsonFiles(path.join(source, lang));
    for (const name of names) fs.copyFileSync(path.join(source, lang, name), path.join(TARGET, lang, name));

    const ids = names.map((name) => `${lang}_${path.basename(name, '.json')}`);
    names.forEach((name, i) => imports.push(`import ${ids[i]} from './${lang}/${name}';`));
    const version = stringsVersion(path.join(TARGET, lang));
    entries.push(`  ${lang}: { version: '${version}', words: { ${ids.map((id) => `...${id}`).join(', ')} } },`);
  }

  const index = [
    '// Written by `npm run strings:sync` from the API repo. Do not edit: change the JSON there and sync again.',
    ...imports,
    '',
    'export const BUILT_IN: Record<string, { version: string; words: Record<string, string> }> = {',
    ...entries,
    '};',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(TARGET, 'index.ts'), index);
  return LANGUAGES.map((lang) => `${lang} ${stringsVersion(path.join(TARGET, lang))}`);
}

if (require.main === module) {
  const apiRepo = path.resolve(process.argv[2] ?? path.join(os.homedir(), 'Personal', 'vyntra'));
  console.log(`Synced words from ${apiRepo}:\n${sync(apiRepo).join('\n')}`);
}

module.exports = { stringsVersion };
