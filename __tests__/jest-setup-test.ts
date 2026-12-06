import { toISODate } from '@/lib/dates';

// Guards the test setup itself (package.json "jest" and jest/global-setup.js).
describe('test setup', () => {
  test('runs in a time zone outside India, so code using the phone date instead of the Indian date fails', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/New_York');
  });

  test('resolves the @/ path alias to src/', () => {
    expect(toISODate(new Date(2026, 0, 31))).toBe('2026-01-31');
  });
});
