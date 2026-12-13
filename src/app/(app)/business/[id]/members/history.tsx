import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { StatusPill } from '@/components/status-pill';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon, type IconName } from '@/components/ui/icon';
import { type Tone, useToneColors } from '@/components/ui/icon-badge';
import { EmptyState } from '@/components/ui/states';
import { Radius, Spacing } from '@/constants/theme';
import { usePaginatedList } from '@/hooks/use-paginated-list';
import { useTheme } from '@/hooks/use-theme';
import { api, type MemberActivity, type Membership, type Payment } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { daysUntil, formatDate, formatTime, toISODate } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { useT, type t as plainT } from '@/lib/i18n';
import { paymentMethodLabel } from '@/lib/payments';
import { isPg } from '@/lib/pg';

type HistoryView = 'timeline' | 'plans';

const ACTIVITY_STYLES: Record<string, { icon: IconName; tone: Tone }> = {
  MEMBER_CREATED: { icon: 'personAdd', tone: 'primary' },
  MEMBER_UPDATED: { icon: 'edit', tone: 'neutral' },
  MEMBERSHIP_RENEWED: { icon: 'renew', tone: 'success' },
  PLAN_CHANGED: { icon: 'swap', tone: 'accent' },
  MEMBERSHIP_EXTENDED: { icon: 'pause', tone: 'accent' },
  MEMBERSHIP_UPDATED: { icon: 'edit', tone: 'accent' },
  PAYMENT_ADDED: { icon: 'money', tone: 'success' },
  PAYMENT_DELETED: { icon: 'money', tone: 'danger' },
  MEMBER_DEACTIVATED: { icon: 'personOff', tone: 'danger' },
  MEMBER_REACTIVATED: { icon: 'check', tone: 'success' },
  // PG tenants
  TENANT_MOVED_IN: { icon: 'bed', tone: 'primary' },
  TENANT_MOVED_OUT: { icon: 'logoutDoor', tone: 'neutral' },
  BED_CHANGED: { icon: 'swap', tone: 'accent' },
  NOTICE_GIVEN: { icon: 'calendar', tone: 'warning' },
  NOTICE_CANCELLED: { icon: 'renew', tone: 'success' },
  TENANCY_UPDATED: { icon: 'edit', tone: 'accent' },
  CHARGE_ADDED: { icon: 'add', tone: 'warning' },
  DISCOUNT_GIVEN: { icon: 'rupee', tone: 'accent' },
  RENT_PAID_BEFORE: { icon: 'check', tone: 'success' },
  DEPOSIT_COLLECT: { icon: 'savings', tone: 'success' },
  DEPOSIT_REFUND: { icon: 'renew', tone: 'primary' },
  DEPOSIT_DEDUCT: { icon: 'wallet', tone: 'warning' },
};

function membershipPill(membership: Membership, t: typeof plainT): { label: string; tone: Tone } {
  if (daysUntil(membership.end_date) < 0) return { label: t('members.plan_ended'), tone: 'neutral' };
  if (daysUntil(membership.start_date) > 0) return { label: t('members.plan_upcoming'), tone: 'accent' };
  return { label: t('members.plan_current'), tone: 'success' };
}

/** Everything that happened to a member (timeline), or their plans with payments and dues. */
export default function MemberHistoryScreen() {
  const memberId = Number(useLocalSearchParams<{ memberId: string }>().memberId);
  const [view, setView] = useState<HistoryView>('timeline');
  const { account } = useBusiness();
  const t = useT();

  // A PG tenant's bills and payments are on their profile; here is just the timeline.
  if (isPg(account)) return <Timeline memberId={memberId} />;

  return (
    <>
      <View style={styles.toggle}>
        <Segmented
          options={[
            { key: 'timeline', label: t('members.timeline') },
            { key: 'plans', label: t('members.plans_and_payments') },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      {view === 'timeline' ? <Timeline memberId={memberId} /> : <Plans memberId={memberId} />}
    </>
  );
}

function Timeline({ memberId }: { memberId: number }) {
  const { account } = useBusiness();
  const t = useT();
  const fetchPage = useCallback(
    (page: number) => api.memberActivity(account.id, memberId, page),
    [account.id, memberId],
  );
  const list = usePaginatedList(fetchPage);

  if (list.items === null) return list.error ? <ErrorBanner message={list.error} /> : <Loading />;
  return (
    <FlatList
      data={list.items}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.timeline}
      renderItem={({ item, index }) => <ActivityRow activity={item} last={index === list.items!.length - 1} />}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      ListEmptyComponent={
        <EmptyState
          icon="history"
          title={t('members.no_history')}
          message={t('members.no_history_message')}
        />
      }
      ListFooterComponent={list.loadingMore ? <Loading /> : null}
    />
  );
}

function ActivityRow({ activity, last }: { activity: MemberActivity; last: boolean }) {
  const theme = useTheme();
  const t = useT();
  const style = ACTIVITY_STYLES[activity.activity_type] ?? { icon: 'info', tone: 'neutral' };
  const colors = useToneColors(style.tone);
  const when = `${formatDate(toISODate(new Date(activity.created_at)))}, ${formatTime(activity.created_at)}`;

  return (
    <View style={styles.activity}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: colors.background }]}>
          <Icon name={style.icon} color={colors.color} size={16} />
        </View>
        {last ? null : <View style={[styles.line, { backgroundColor: theme.border }]} />}
      </View>
      <View style={[styles.activityBody, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.activityText, { color: theme.text }]}>{activity.description}</Text>
        <Text style={[styles.activityMeta, { color: theme.textSecondary }]}>
          {when} · {activity.created_by ?? t('members.automatic')}
        </Text>
      </View>
    </View>
  );
}

function Plans({ memberId }: { memberId: number }) {
  const { account } = useBusiness();
  const t = useT();
  const fetchPage = useCallback(
    (page: number) => api.memberships(account.id, memberId, page),
    [account.id, memberId],
  );
  const list = usePaginatedList(fetchPage);

  if (list.items === null) return list.error ? <ErrorBanner message={list.error} /> : <Loading />;
  return (
    <FlatList
      data={list.items}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => <MembershipCard membership={item} />}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      ListEmptyComponent={
        <EmptyState icon="plans" title={t('members.no_memberships')} message={t('members.no_memberships_message')} />
      }
      ListFooterComponent={list.loadingMore ? <Loading /> : null}
    />
  );
}

function MembershipCard({ membership }: { membership: Membership }) {
  const theme = useTheme();
  const t = useT();
  const balance = Number(membership.balance);

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.plan, { color: theme.text }]}>{membership.membership_plan.name}</Text>
          <Text style={[styles.dates, { color: theme.textSecondary }]}>
            {formatDate(membership.start_date)} – {formatDate(membership.end_date)}
          </Text>
        </View>
        <StatusPill {...membershipPill(membership, t)} />
      </View>

      <View style={[styles.duesRow, { borderColor: theme.border }]}>
        <Stat label={t('members.payable')} value={formatMoney(membership.net_payable)} color={theme.text} />
        <Stat label={t('members.paid')} value={formatMoney(membership.amount_paid)} color={theme.success} />
        <Stat
          label={t('members.balance')}
          value={formatMoney(membership.balance)}
          color={balance > 0 ? theme.danger : theme.textSecondary}
        />
      </View>

      {Number(membership.discount) > 0 ? (
        <Text style={[styles.note, { color: theme.textSecondary }]}>
          {t('members.discount_on', { discount: formatMoney(membership.discount), amount: formatMoney(membership.amount) })}
        </Text>
      ) : null}

      {membership.payments.length > 0 ? (
        <View style={styles.payments}>
          {membership.payments.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} />
          ))}
        </View>
      ) : (
        <Text style={[styles.note, { color: theme.textSecondary }]}>{t('members.no_payments')}</Text>
      )}
    </Card>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  const theme = useTheme();
  return (
    <View style={[styles.paymentRow, { borderColor: theme.border }]}>
      <Text style={[styles.paymentAmount, { color: theme.text }]}>{formatMoney(payment.amount)}</Text>
      <Text style={[styles.paymentMeta, { color: theme.textSecondary }]}>
        {formatDate(toISODate(new Date(payment.payment_date)))} ·{' '}
        {paymentMethodLabel(payment.payment_method)}
        {payment.transaction_reference ? ` · ${payment.transaction_reference}` : ''}
      </Text>
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  const theme = useTheme();
  return (
    <View style={styles.flex}>
      <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function Loading() {
  const theme = useTheme();
  return <ActivityIndicator style={styles.loading} color={theme.primary} />;
}

const styles = StyleSheet.create({
  toggle: {
    paddingHorizontal: Spacing.three + 4,
    paddingTop: Spacing.three,
  },
  timeline: {
    padding: Spacing.three,
  },
  activity: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  rail: {
    alignItems: 'center',
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: 2,
  },
  activityBody: {
    flex: 1,
    gap: 4,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.md,
    marginBottom: Spacing.two,
  },
  activityText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  activityMeta: {
    fontSize: 12,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  plan: {
    fontSize: 16,
    fontWeight: '700',
  },
  dates: {
    fontSize: 13,
    marginTop: 2,
  },
  duesRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two + 2,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  note: {
    fontSize: 13,
  },
  payments: {
    gap: Spacing.two,
  },
  paymentRow: {
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  paymentAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  paymentMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  loading: {
    margin: Spacing.four,
  },
});
