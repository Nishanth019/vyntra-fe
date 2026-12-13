import type { Attendance, DurationType, Member } from '@/lib/api';
import { formatTime } from '@/lib/dates';
import { t } from '@/lib/i18n';

/** Amounts are stored without a currency; the app shows them in rupees. */
export function formatMoney(amount: string | number) {
  const value = Number(amount);
  const text = Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: Number.isInteger(value) ? 0 : 2 });
  return `${value < 0 ? '−' : ''}₹${text}`;
}

/** An amount for a money input: rounded to paise, without float noise (3703.6499999999996 → "3703.65"). */
export function moneyInput(amount: number) {
  return String(Math.round(amount * 100) / 100);
}

const DURATIONS: Record<string, { one: string; other: string; unit: string }> = {
  DAY: { one: 'plans.duration_day_one', other: 'plans.duration_day_other', unit: 'plans.unit_day' },
  MONTH: { one: 'plans.duration_month_one', other: 'plans.duration_month_other', unit: 'plans.unit_month' },
  YEAR: { one: 'plans.duration_year_one', other: 'plans.duration_year_other', unit: 'plans.unit_year' },
};

/** e.g. "1 Month", "3 Months", "15 Days". */
export function formatDuration(value: number, type: DurationType) {
  const keys = DURATIONS[type.code];
  if (keys) return t(value === 1 ? keys.one : keys.other, { count: value });
  const unit = type.name.replace(/s$/i, '');
  return `${value} ${unit}${value === 1 ? '' : 's'}`;
}

/** A duration type's name ("Month"), in the app's language when it's one we know. */
export function durationUnitName(type: DurationType) {
  const keys = DURATIONS[type.code];
  return keys ? t(keys.unit) : type.name;
}

export function memberName(member: Pick<Member, 'first_name' | 'last_name'>) {
  return [member.first_name, member.last_name].filter(Boolean).join(' ');
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** e.g. "In 7:30 AM · Out 9:05 AM". */
export function attendanceTimes(record: Attendance) {
  if (!record.check_in_time) return t('attendance.no_time');
  const checkIn = formatTime(record.check_in_time);
  return record.check_out_time
    ? t('attendance.time_in_out', { in: checkIn, out: formatTime(record.check_out_time) })
    : t('attendance.time_in', { time: checkIn });
}
