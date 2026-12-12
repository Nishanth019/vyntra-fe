import { File, Paths } from 'expo-file-system';

/** Words downloaded for one language. `builtIn` is the version of the words this build shipped with. */
export type SavedWords = { builtIn: string; version: string; words: Record<string, string> };

// A file per language (tens of KB: too big for SecureStore). The web build uses words-cache.web.ts.
const file = (language: string) => new File(Paths.document, `words-${language}.json`);

export async function readWords(language: string): Promise<SavedWords | null> {
  try {
    const saved = file(language);
    return saved.exists ? JSON.parse(await saved.text()) : null;
  } catch {
    return null;
  }
}

export function saveWords(language: string, words: SavedWords) {
  try {
    const saved = file(language);
    if (!saved.exists) saved.create();
    saved.write(JSON.stringify(words));
  } catch {}
}
