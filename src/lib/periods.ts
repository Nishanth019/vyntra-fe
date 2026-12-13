import { addDays, toISODate } from '@/lib/dates';

export type PeriodKey =
  | 'thisMonth'
  | 'lastMonth'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisQuarter'
  | 'lastQuarter'
  | 'thisYear'
  | 'lastYear'
  | 'today'
  | 'yesterday'
  | 'custom';

/** `labelKey` is a words key (e.g. `insights.period_this_month`), translated where it is shown. */
export type Period = { key: PeriodKey; labelKey: string; from: string; to: string };

/** Report periods relative to today (weeks start on Monday). "Custom" starts as this month. */
export function getPeriods(today = new Date()): Period[] {
  const y = today.getFullYear();
  const m = today.getMonth();
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const quarter = Math.floor(m / 3) * 3;
  const range = (key: PeriodKey, labelKey: string, from: Date, to: Date) => ({
    key,
    labelKey,
    from: toISODate(from),
    to: toISODate(to),
  });

  return [
    range('thisMonth', 'insights.period_this_month', new Date(y, m, 1), today),
    range('lastMonth', 'insights.period_last_month', new Date(y, m - 1, 1), new Date(y, m, 0)),
    range('thisWeek', 'insights.period_this_week', monday, today),
    range('lastWeek', 'insights.period_last_week', addDays(monday, -7), addDays(monday, -1)),
    range('thisQuarter', 'insights.period_this_quarter', new Date(y, quarter, 1), today),
    range('lastQuarter', 'insights.period_last_quarter', new Date(y, quarter - 3, 1), new Date(y, quarter, 0)),
    range('thisYear', 'insights.period_this_year', new Date(y, 0, 1), today),
    range('lastYear', 'insights.period_last_year', new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)),
    range('today', 'common.today', today, today),
    range('yesterday', 'common.yesterday', addDays(today, -1), addDays(today, -1)),
    range('custom', 'insights.period_custom', new Date(y, m, 1), today),
  ];
}
