import { StyleSheet, Text, View } from 'react-native';

import { useToneColors, type Tone } from '@/components/ui/icon-badge';
import { Radius, Spacing } from '@/constants/theme';
import type { Member } from '@/lib/api';
import { daysUntil, formatDate } from '@/lib/dates';
import { t as plainT } from '@/lib/i18n';

/**
 * Where a member's membership stands today, e.g. "Expired" or "3 days left".
 * Pass the component's `useT()` as `t` so the words change at once with the language (the React Compiler keeps the
 * result while `member` is the same).
 */
export function membershipStatus(member: Member, t: typeof plainT = plainT): { label: string; tone: Tone } {
  if (member.status === 'inactive') return { label: t('members.status_inactive'), tone: 'neutral' };
  if (member.status === 'no_plan' || !member.membership) return { label: t('members.status_no_plan'), tone: 'neutral' };
  if (member.status === 'expired') return { label: t('members.status_expired'), tone: 'danger' };
  if (member.status === 'upcoming') {
    return { label: t('members.status_starts', { date: formatDate(member.membership.start_date) }), tone: 'accent' };
  }

  // Active (a plan covers today).
  if (member.next_membership) {
    return { label: t('members.status_renewed_till', { date: formatDate(member.next_membership.end_date) }), tone: 'success' };
  }
  const days = daysUntil(member.membership.end_date);
  if (days === 0) return { label: t('members.status_ends_today'), tone: 'warning' };
  if (days <= 7) {
    const label = days === 1 ? t('members.status_days_left_one', { count: days }) : t('members.status_days_left_other', { count: days });
    return { label, tone: 'warning' };
  }
  return { label: t('members.status_till', { date: formatDate(member.membership.end_date) }), tone: 'success' };
}

/** A soft colored pill; `dot` adds a status dot before the label. */
export function StatusPill({ label, tone, dot = false }: { label: string; tone: Tone; dot?: boolean }) {
  const { color, background } = useToneColors(tone);

  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three - 4,
    paddingVertical: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
  },
});
