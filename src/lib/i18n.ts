import { getLocales } from 'expo-localization';
import { useMemo, useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import { storage } from '@/lib/storage';
import { readWords, saveWords } from '@/lib/words-cache';
import { downloaded, getState, isLanguage, subscribe, translate, update, type Language, type Params } from '@/lib/words';
import { BUILT_IN } from '@/strings';

/**
 * The app's words in English, Hindi, Kannada or Telugu.
 *
 * Every language is built in (src/strings, copied from the API by `npm run strings:sync`), so the app works offline
 * and never shows a raw key. Newer words are downloaded from GET /config/ in the background and kept on the phone.
 * Keys are full literals like `t('auth.login_button')`; see tasks/app-language/02 for the rules.
 */
export { getLanguage, isLanguage, LANGUAGES, t, translate, type Language, type Params } from '@/lib/words';

const STORAGE_KEY = 'app_language';

/** The chosen language, and whether this phone has chosen one yet. */
export function useLanguage() {
  return useSyncExternalStore(subscribe, getState, getState);
}

/** `t` for components: re-renders them when the language or the downloaded words change. */
export function useT() {
  const current = useLanguage();
  return useMemo(() => (key: string, params?: Params) => translate(current.language, key, params), [current]);
}

function phoneLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode; // "hi" for hi-IN; "ta" or unknown falls back to English
    return isLanguage(code) ? code : 'en';
  } catch {
    return 'en';
  }
}

async function loadSavedWords(language: Language) {
  const saved = await readWords(language);
  // Words saved by an older build may lack keys this build uses: only keep them if the built-in words are the same.
  if (saved && saved.builtIn === BUILT_IN[language].version) downloaded[language] = saved;
}

/** Asks the API for newer words; offline or an error keeps what we have, without a message. */
async function downloadWords() {
  const language = getState().language;
  try {
    const config = await api.config(language, downloaded[language]?.version ?? BUILT_IN[language].version);
    // No `strings`: ours are current. Another language picked meanwhile: this late answer must not win.
    if (!config.strings || getState().language !== language) return;
    downloaded[language] = { version: config.strings_version, words: config.strings };
    saveWords(language, { builtIn: BUILT_IN[language].version, ...downloaded[language] });
    update();
  } catch {}
}

/** Restores this phone's language (or pre-selects the phone's own) and its saved words; call once at startup. */
export async function loadLanguage() {
  const saved = await storage.get(STORAGE_KEY).catch(() => null);
  const language = isLanguage(saved) ? saved : phoneLanguage();
  await loadSavedWords(language);
  update({ language, chosen: isLanguage(saved) });
  downloadWords();
}

/** Switches the whole app at once and remembers the choice on this phone. */
export function setLanguage(language: Language) {
  update({ language, chosen: true });
  storage.set(STORAGE_KEY, language).catch(() => {});
  (async () => {
    if (!downloaded[language]) {
      await loadSavedWords(language);
      if (downloaded[language]) update();
    }
    await downloadWords();
  })();
}

/** The account's saved language is used only when this phone has never chosen (e.g. a second phone). */
export function adoptAccountLanguage(language: unknown) {
  if (!getState().chosen && isLanguage(language)) setLanguage(language);
}
