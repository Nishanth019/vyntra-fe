import type { MemberQuery } from '@/lib/api';
import { addDays, toISODate } from '@/lib/dates';

export type MemberFilterKey =
  | 'all'
  | 'live'
  | 'expired'
  | 'expiring3'
  | 'expiring7'
  | 'expiring15'
  | 'dues'
  | 'inactive';

type MemberFilter = {
  key: MemberFilterKey;
  /** A word key, translated at render. */
  label: string;
  /** Extra query params for GET /members/, relative to today. */
  query: (today: Date) => Omit<MemberQuery, 'business_account_id'>;
};

/** Active members whose current membership ends between `from` and `to` days from today. */
function endingBetween(today: Date, from?: number, to?: number) {
  return {
    is_active: true,
    end_date_from: from === undefined ? undefined : toISODate(addDays(today, from)),
    end_date_to: to === undefined ? undefined : toISODate(addDays(today, to)),
  };
}

export const MEMBER_FILTERS: MemberFilter[] = [
  { key: 'all', label: 'common.all', query: () => ({}) },
  { key: 'live', label: 'members.status_active', query: () => ({ status: 'live' }) },
  { key: 'expired', label: 'members.status_expired', query: () => ({ status: 'expired' }) },
  { key: 'expiring3', label: 'members.filter_ending_0_3', query: (today) => endingBetween(today, 0, 3) },
  { key: 'expiring7', label: 'members.filter_ending_4_7', query: (today) => endingBetween(today, 4, 7) },
  { key: 'expiring15', label: 'members.filter_ending_8_15', query: (today) => endingBetween(today, 8, 15) },
  { key: 'dues', label: 'members.filter_dues', query: () => ({ has_dues: true }) },
  { key: 'inactive', label: 'members.status_inactive', query: () => ({ is_active: false }) },
];

export function isMemberFilterKey(value: unknown): value is MemberFilterKey {
  return MEMBER_FILTERS.some((filter) => filter.key === value);
}

/** Shown on a member's expired card (membership-card.tsx). The Members list shows `members.auto_inactive_note`. */
export const AUTO_INACTIVE_NOTE =
  'Expired members move to Inactive automatically 1 week after their plan ends. Renew or reactivate them anytime when they come back.';
