/// <reference types="node" />
import fs from 'fs';
import os from 'os';
import path from 'path';

import { t, translate } from '@/lib/i18n';
import { BUILT_IN } from '@/strings';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { stringsVersion } = require('../scripts/sync-strings.js');

const SRC = path.join(__dirname, '..', 'src');
const STRINGS = path.join(SRC, 'strings');
const AREAS = fs.readdirSync(path.join(STRINGS, 'en')).map((name) => path.basename(name, '.json'));

function sourceFiles(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return full === STRINGS ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Every string literal shaped like `<area>.<name>` for a known area, so keys kept in constants count too. */
function usedKeys() {
  const keys = new Set<string>();
  const literal = /['"`]([a-z]+)\.([a-z0-9_]+)['"`]/g;
  for (const file of sourceFiles(SRC)) {
    for (const [, area, name] of fs.readFileSync(file, 'utf8').matchAll(literal)) {
      if (AREAS.includes(area)) keys.add(`${area}.${name}`);
    }
  }
  return [...keys].sort();
}

test('every key used in the app has an English word', () => {
  const keys = usedKeys();
  expect(keys.length).toBeGreaterThan(50);
  expect(keys.filter((key) => !BUILT_IN.en.words[key])).toEqual([]);
});

test('lists the keys not yet translated (does not fail)', () => {
  const missing = ['hi', 'kn', 'te']
    .map((lang) => [lang, usedKeys().filter((key) => !BUILT_IN[lang].words[key])] as const)
    .filter(([, keys]) => keys.length > 0);
  if (missing.length) console.log(missing.map(([lang, keys]) => `Missing in ${lang}: ${keys.join(', ')}`).join('\n'));
});

describe('t()', () => {
  test('is English with no setup', () => {
    expect(t('common.save')).toBe('Save');
  });

  test('uses the chosen language', () => {
    expect(translate('hi', 'common.save')).toBe(BUILT_IN.hi.words['common.save']);
    expect(translate('hi', 'common.save')).not.toBe('Save');
  });

  test('falls back to English for a word not translated yet', () => {
    const key = Object.keys(BUILT_IN.en.words)[0];
    const saved = BUILT_IN.te.words[key];
    delete BUILT_IN.te.words[key];
    try {
      expect(translate('te', key)).toBe(BUILT_IN.en.words[key]);
    } finally {
      BUILT_IN.te.words[key] = saved;
    }
  });

  test('never returns the key', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(translate('hi', 'common.no_such_word')).toBe('');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('fills {blanks} from params and leaves unknown ones', () => {
    BUILT_IN.en.words['common.test_blank'] = 'Hello, {name}! {count} due, {other}';
    try {
      expect(t('common.test_blank', { name: 'Ravi', count: 3 })).toBe('Hello, Ravi! 3 due, {other}');
    } finally {
      delete BUILT_IN.en.words['common.test_blank'];
    }
  });
});

describe('sync script', () => {
  test('computes the version exactly like the API', () => {
    // The same pinned files as the API's test (task 01).
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'strings-'));
    fs.writeFileSync(path.join(folder, 'b.json'), '{}\n');
    fs.writeFileSync(path.join(folder, 'a.json'), '{\n  "a.x": "1"\n}\n');
    expect(stringsVersion(folder)).toBe('400143aea0dc');
    fs.rmSync(folder, { recursive: true });
  });

  test('src/strings/index.ts is up to date with the JSON files', () => {
    for (const lang of ['en', 'hi', 'kn', 'te']) {
      expect(BUILT_IN[lang].version).toBe(stringsVersion(path.join(STRINGS, lang)));
    }
  });
});
