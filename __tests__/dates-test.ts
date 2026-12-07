import {
  addDays, daysBetween, daysUntil, formatDateInput, indiaToday, isValidISODate, parseISODate, toISODate,
} from '@/lib/dates';

describe('toISODate / parseISODate', () => {
  test.each(['2024-02-29', '2025-12-31', '2026-01-01', '2026-03-08', '2026-11-01'])('%s round-trips', (iso) => {
    expect(toISODate(parseISODate(iso))).toBe(iso);
  });

  test('parses as a local date, not UTC (no day shift)', () => {
    const date = parseISODate('2026-01-31');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 0, 31]);
  });
});

describe('isValidISODate', () => {
  test.each(['2024-02-29', '2026-01-31', '2026-12-31'])('%s is valid', (iso) => {
    expect(isValidISODate(iso)).toBe(true);
  });
  test.each(['2025-02-29', '2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-1-5', '', '31-01-2026'])(
    '%s is not valid',
    (text) => expect(isValidISODate(text)).toBe(false),
  );
});

describe('addDays', () => {
  test('across the year end and the leap day', () => {
    expect(toISODate(addDays(parseISODate('2025-12-31'), 1))).toBe('2026-01-01');
    expect(toISODate(addDays(parseISODate('2024-02-28'), 1))).toBe('2024-02-29');
    expect(toISODate(addDays(parseISODate('2024-03-01'), -1))).toBe('2024-02-29');
  });
  test('across a summer-time change (a 23-hour day in New York)', () => {
    expect(toISODate(addDays(parseISODate('2026-03-07'), 2))).toBe('2026-03-09');
  });
});

describe('daysBetween', () => {
  test('whole days, also across summer time and leap years', () => {
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
    expect(daysBetween('2026-11-01', '2026-11-02')).toBe(1);
    expect(daysBetween('2024-02-01', '2024-03-01')).toBe(29);
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1);
    expect(daysBetween('2026-01-10', '2026-01-01')).toBe(-9);
  });

  test('daysUntil counts from today', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 10) });
    expect(daysUntil('2026-12-10')).toBe(3);
    expect(daysUntil('2026-12-06')).toBe(-1);
    jest.useRealTimers();
  });
});

test('formatDateInput turns typed digits into YYYY-MM-DD', () => {
  expect(formatDateInput('20240229')).toBe('2024-02-29');
  expect(formatDateInput('2024/02')).toBe('2024-02');
  expect(formatDateInput('202602281234')).toBe('2026-02-28');
});

test('indiaToday is the date in India (UTC+5:30) whatever the phone time zone', () => {
  expect(indiaToday(new Date('2026-12-06T18:29:59Z'))).toBe('2026-12-06');
  expect(indiaToday(new Date('2026-12-06T18:30:00Z'))).toBe('2026-12-07');
  expect(indiaToday(new Date('2025-12-31T18:30:00Z'))).toBe('2026-01-01');
  expect(indiaToday(new Date('2024-02-28T20:00:00Z'))).toBe('2024-02-29');
});
