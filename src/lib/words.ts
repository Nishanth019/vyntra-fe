import { BUILT_IN } from '@/strings';

/**
 * The words store behind `@/lib/i18n` (import from there). It is separate only so that api.ts can use t() for its
 * own messages while i18n.ts calls the API, without the two importing each other.
 */

export type Language = 'en' | 'hi' | 'kn' | 'te';

export const LANGUAGES: { code: Language; name: string; english: string; letter: string }[] = [
  { code: 'en', name: 'English', english: 'English', letter: 'A' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', letter: 'अ' },
  { code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada', letter: 'ಅ' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', letter: 'అ' },
];

export type Params = Record<string, string | number>;
export type Words = { version: string; words: Record<string, string> };

/** `chosen`: this phone has picked a language (until then the first screen asks). */
let state: { language: Language; chosen: boolean } = { language: 'en', chosen: false };
/** Words downloaded from the API, with the version they came with. */
export const downloaded: Partial<Record<Language, Words>> = {};
const listeners = new Set<() => void>();

export function update(next: Partial<typeof state> = {}) {
  // A new object on every change (also when only downloaded words changed), so hooks re-render.
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language.code === value);
}

/** The word for `key` in `language`, else in English; '' (never the key) if English has none either. */
export function translate(language: Language, key: string, params?: Params) {
  const value =
    downloaded[language]?.words[key] || BUILT_IN[language]?.words[key] || downloaded.en?.words[key] || BUILT_IN.en.words[key];
  if (!value) {
    if (__DEV__) console.warn(`No English word for "${key}": add it to vyntra/strings/en/ and run npm run strings:sync`);
    return '';
  }
  return params ? value.replace(/\{(\w+)\}/g, (blank, name) => (name in params ? String(params[name]) : blank)) : value;
}

/** The word in the chosen language. Works outside React too; in components use `useT()` so words change at once. */
export function t(key: string, params?: Params) {
  return translate(state.language, key, params);
}

export function getLanguage() {
  return state.language;
}

export function getState() {
  return state;
}
