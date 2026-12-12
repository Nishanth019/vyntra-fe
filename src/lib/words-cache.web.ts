/** Words downloaded for one language. `builtIn` is the version of the words this build shipped with. */
export type SavedWords = { builtIn: string; version: string; words: Record<string, string> };

const key = (language: string) => `words_${language}`;

export async function readWords(language: string): Promise<SavedWords | null> {
  try {
    const saved = localStorage.getItem(key(language));
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export function saveWords(language: string, words: SavedWords) {
  try {
    localStorage.setItem(key(language), JSON.stringify(words));
  } catch {}
}
