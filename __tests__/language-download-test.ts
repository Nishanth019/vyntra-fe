import { api } from '@/lib/api';
import { setLanguage, t, translate } from '@/lib/i18n';
import { saveWords } from '@/lib/words-cache';
import { BUILT_IN } from '@/strings';

jest.mock('@/lib/api', () => ({ api: { config: jest.fn() } }));
jest.mock('@/lib/storage', () => ({ storage: { get: jest.fn(async () => null), set: jest.fn(async () => {}) } }));
jest.mock('@/lib/words-cache', () => ({ readWords: jest.fn(async () => null), saveWords: jest.fn() }));

const config = api.config as jest.Mock;
/** Lets the background download (a dynamic import, then the request) finish. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => config.mockReset());

test('newer words from the API are used at once and kept with their version', async () => {
  config.mockResolvedValue({ languages: [], strings_version: 'new123456789', strings: { 'common.save': 'बचाएं' } });
  setLanguage('hi');
  await flush();

  expect(config).toHaveBeenCalledWith('hi', BUILT_IN.hi.version);
  expect(t('common.save')).toBe('बचाएं');
  // Words the download doesn't have still come from the built-in Hindi.
  expect(t('common.cancel')).toBe(BUILT_IN.hi.words['common.cancel']);
  expect(saveWords).toHaveBeenCalledWith('hi', {
    builtIn: BUILT_IN.hi.version,
    version: 'new123456789',
    words: { 'common.save': 'बचाएं' },
  });
});

test('a late answer for the language picked before does not win', async () => {
  let answerKannada: (value: unknown) => void = () => {};
  config.mockImplementation((lang: string) =>
    lang === 'kn'
      ? new Promise((resolve) => (answerKannada = resolve))
      : Promise.resolve({ languages: [], strings_version: BUILT_IN.te.version }),
  );
  setLanguage('kn');
  await flush();
  setLanguage('te');
  await flush();
  answerKannada({ languages: [], strings_version: 'late12345678', strings: { 'common.save': 'LATE' } });
  await flush();

  expect(t('common.save')).toBe(BUILT_IN.te.words['common.save']);
  expect(translate('kn', 'common.save')).toBe(BUILT_IN.kn.words['common.save']);
});

test('offline or a 400 keeps the words we have', async () => {
  config.mockRejectedValue(new Error('offline'));
  setLanguage('kn');
  await flush();
  expect(t('common.save')).toBe(BUILT_IN.kn.words['common.save']);
});
