import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import type { PlanMode } from '@/components/membership-card';
import { PaymentMethodPicker } from '@/components/payment-method-picker';
import { PlanOptions } from '@/components/plan-option';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, type Member, type MembershipPlan } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { confirm } from '@/lib/confirm';
import { addDays, daysUntil, formatDate, isValidISODate, parseISODate, toISODate } from '@/lib/dates';
import { formatMoney, memberName } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { paymentAmountError } from '@/lib/payments';
import { FieldError } from '@/components/ui/field-error';

const TITLES: Record<PlanMode, string> = {
  renew: 'plans.title_renew',
  change: 'plans.title_change',
  early: 'plans.title_early',
  extend: 'plans.title_extend',
  edit: 'plans.title_edit',
};

const EXTEND_PRESETS = [7, 15, 30];

function isPlanMode(value: unknown): value is PlanMode {
  return value === 'renew' || value === 'change' || value === 'early' || value === 'extend' || value === 'edit';
}

/** Renew, change plan, extend or correct a member's membership. */
export default function MembershipPlanScreen() {
  const t = useT();
  const { account } = useBusiness();
  // `target=next` edits the renewed-early next plan instead of the current one.
  const params = useLocalSearchParams<{ memberId: string; mode: string; target?: string }>();
  const memberId = Number(params.memberId);
  const mode: PlanMode = isPlanMode(params.mode) ? params.mode : 'renew';

  const fetchData = useCallback(async () => {
    const [member, plans] = await Promise.all([api.member(account.id, memberId), api.plans(account.id)]);
    return { member, plans: plans.results.filter((plan) => plan.is_active) };
  }, [account.id, memberId]);
  const { data, error, retry } = useResource(fetchData);

  if (!data) return <LoadingState error={error} onRetry={retry} />;

  return (
    <>
      <Stack.Screen options={{ title: t(TITLES[mode]) }} />
      {mode === 'renew' || mode === 'change' || mode === 'early' ? (
        <NewPlanForm mode={mode} member={data.member} plans={data.plans} />
      ) : (
        <AdjustForm mode={mode} member={data.member} next={params.target === 'next'} />
      )}
    </>
  );
}

type NewPlanMode = 'renew' | 'change' | 'early';

const ACTIONS = { renew: 'renew', change: 'change_plan', early: 'renew_early' } as const;

function NewPlanForm({ mode, member, plans }: { mode: NewPlanMode; member: Member; plans: MembershipPlan[] }) {
  const theme = useTheme();
  const t = useT();
  const { account } = useBusiness();

  const currentPlanId = member.membership?.membership_plan.id ?? null;
  // A future plan starts after the current one ends (any later date is fine).
  const earliestNext = member.membership ? addDays(parseISODate(member.membership.end_date), 1) : new Date();
  // Change Plan replaces the current plan from a date between its start and today.
  const todayISO = toISODate(new Date());
  const currentStart = member.membership?.start_date ?? todayISO;
  const changeFrom = currentStart < todayISO ? currentStart : todayISO;
  const changeTo = currentStart > todayISO ? currentStart : todayISO;
  const [planId, setPlanId] = useState<number | null>(mode === 'change' ? null : currentPlanId);
  const [startDate, setStartDate] = useState(toISODate(mode === 'early' ? earliestNext : new Date()));
  const [discount, setDiscount] = useState('');
  const [recordPayment, setRecordPayment] = useState(true);
  const [payment, setPayment] = useState({ amount: '', method: 'CASH', reference: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const plan = plans.find((item) => item.id === planId);
  const discountValue = Math.min(Number(discount || 0), Number(plan?.amount ?? 0));
  const payable = plan ? Math.max(0, Number(plan.amount) - discountValue) : 0;

  async function save() {
    const next: Record<string, string> = {};
    if (!plan) next.membership_plan_id = t('plans.choose_plan');
    if (!isValidISODate(startDate)) next.start_date = t('plans.choose_start');
    else if (mode === 'early' && startDate < toISODate(earliestNext)) {
      next.start_date = t('plans.start_on_or_after', { date: formatDate(toISODate(earliestNext)) });
    } else if (mode === 'change' && (startDate < changeFrom || startDate > changeTo)) {
      next.start_date = t('plans.start_between', { from: formatDate(changeFrom), to: formatDate(changeTo) });
    }
    if (discount && plan && Number(discount) > Number(plan.amount)) next.discount = t('plans.discount_too_big');
    const amount = Number(payment.amount);
    const amountError = recordPayment && plan ? paymentAmountError(payment.amount, payable) : '';
    if (amountError) next.payment_amount = amountError;
    setErrors(next);
    if (Object.keys(next).length > 0 || !plan) return;

    if (mode === 'change' && member.membership) {
      const ok = await confirm(
        t('plans.replace_title'),
        t('plans.replace_message', {
          current: member.membership.membership_plan.name,
          plan: plan.name,
          date: formatDate(startDate),
        }),
        t('plans.replace_button'),
      );
      if (!ok) return;
    }

    setSaving(true);
    setFormError('');
    try {
      await api.membershipAction(account.id, {
        action: ACTIONS[mode],
        member_id: member.id,
        membership_plan_id: plan.id,
        start_date: startDate,
        ...(discount ? { discount: Number(discount).toFixed(2) } : {}),
        ...(recordPayment
          ? {
              payment: {
                amount: amount.toFixed(2),
                payment_method: payment.method,
                ...(payment.reference.trim() ? { transaction_reference: payment.reference.trim() } : {}),
              },
            }
          : {}),
      });
      router.back();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}

      <Card
        title={memberName(member)}
        subtitle={
          mode === 'renew'
            ? t('plans.renew_subtitle')
            : mode === 'early'
              ? t('plans.early_subtitle')
              : t('plans.change_subtitle')
        }>
        <PlanOptions plans={plans} value={planId} onChange={setPlanId} />
        <FieldError message={errors.membership_plan_id} />

        {mode === 'change' && member.membership ? (
          <View style={[styles.info, { backgroundColor: theme.primarySoft }]}>
            <Icon name="info" color={theme.primary} size={18} />
            <Text style={[styles.infoText, { color: theme.primary }]}>
              {t(currentStart <= todayISO ? 'plans.change_info_past' : 'plans.change_info_future', {
                start: formatDate(currentStart),
                today: formatDate(todayISO),
              })}{' '}
              {t('plans.change_info_use_future')}
            </Text>
          </View>
        ) : null}
        <DateField
          label={t('plans.start_date')}
          required
          value={startDate}
          onChange={setStartDate}
          error={errors.start_date}
          minimumDate={mode === 'early' ? earliestNext : mode === 'change' ? parseISODate(changeFrom) : undefined}
          maximumDate={mode === 'change' ? parseISODate(changeTo) : undefined}
          note={
            mode === 'early' && member.membership
                ? t('plans.current_ends_note', { date: formatDate(member.membership.end_date) })
                : undefined
          }
        />

        <TextField
          label={t('plans.discount_label')}
          icon="money"
          placeholder="0"
          keyboardType="decimal-pad"
          value={discount}
          onChangeText={(text) => setDiscount(text.replace(/[^\d.]/g, ''))}
          error={errors.discount}
          hint={plan ? ({ text: t('plans.payable_hint', { amount: formatMoney(payable) }), tone: 'muted' } as const) : undefined}
        />
      </Card>

      <Card
        title={t('plans.payment_card')}
        subtitle={recordPayment ? undefined : t('plans.payment_off_hint')}
        action={
          <Switch
            value={recordPayment}
            onValueChange={setRecordPayment}
            trackColor={{ true: theme.primary, false: theme.border }}
              thumbColor={theme.onPrimary}
            accessibilityLabel={t('plans.record_payment_switch')}
          />
        }>
        {recordPayment ? (
          <>
            <TextField
              label={t('payments.amount_received')}
              icon="money"
              placeholder={plan ? t('plans.amount_up_to', { amount: payable }) : t('plans.choose_plan_first')}
              keyboardType="decimal-pad"
              value={payment.amount}
              onChangeText={(text) => setPayment((current) => ({ ...current, amount: text.replace(/[^\d.]/g, '') }))}
              error={errors.payment_amount}
            />
            <PaymentMethodPicker
                value={payment.method}
                onChange={(method) => setPayment((current) => ({ ...current, method }))}
              />
            <TextField
              label={t('payments.reference')}
              icon="document"
              placeholder={t('payments.reference_short_placeholder')}
              autoCapitalize="characters"
              value={payment.reference}
              onChangeText={(text) => setPayment((current) => ({ ...current, reference: text }))}
            />
          </>
        ) : null}
      </Card>

      <Button title={t(TITLES[mode])} icon="renew" loading={saving} onPress={save} />
    </Screen>
  );
}

function AdjustForm({ mode, member, next }: { mode: 'extend' | 'edit'; member: Member; next: boolean }) {
  const theme = useTheme();
  const t = useT();
  const { account } = useBusiness();
  const membership = (next ? member.next_membership : member.membership)!;

  // Extend: the new end date (presets add days to the current one).
  const [newEnd, setNewEnd] = useState('');
  const days = newEnd ? daysUntil(newEnd) - daysUntil(membership.end_date) : 0;
  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState(membership.start_date);
  const [discount, setDiscount] = useState(String(Number(membership.discount)));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    const next: Record<string, string> = {};
    if (mode === 'extend' && !(days >= 1 && days <= 365)) next.extend_days = t('plans.extend_range');
    if (mode === 'edit' && !isValidISODate(startDate)) next.start_date = t('plans.choose_start');
    if (mode === 'edit' && Number(discount || 0) > Number(membership.amount)) {
      next.discount = t('plans.discount_too_big');
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    setFormError('');
    try {
      await api.updateMembership(
        account.id,
        membership.id,
        mode === 'extend'
          ? { extend_days: days, reason: reason.trim() }
          : { start_date: startDate, discount: Number(discount || 0).toFixed(2) },
      );
      router.back();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setSaving(false);
    }
  }

  const endPlus = (n: number) => toISODate(addDays(parseISODate(membership.end_date), n));

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}
      <Card
        title={`${memberName(member)} · ${membership.membership_plan.name}`}
        subtitle={`${formatDate(membership.start_date)} – ${formatDate(membership.end_date)}`}>
        {mode === 'extend' ? (
          <>
            <Text style={[styles.note, { color: theme.textSecondary }]}>
              {t('plans.extend_note')}
            </Text>
            <View style={styles.row}>
              {EXTEND_PRESETS.map((preset) => (
                <View key={preset} style={styles.flex}>
                  <Chip label={t('plans.plus_days', { count: preset })} selected={days === preset} onPress={() => setNewEnd(endPlus(preset))} />
                </View>
              ))}
            </View>
            <DateField
              label={t('plans.new_end_date')}
              required
              value={newEnd}
              onChange={setNewEnd}
              minimumDate={parseISODate(endPlus(1))}
              error={errors.extend_days}
              note={
                days > 0
                  ? t(days === 1 ? 'plans.adds_days_one' : 'plans.adds_days_other', { count: days, date: formatDate(newEnd) })
                  : undefined
              }
            />
            <TextField
              label={t('plans.reason')}
              placeholder={t('plans.reason_placeholder')}
              value={reason}
              onChangeText={setReason}
            />
          </>
        ) : (
          <>
            <DateField
              label={t('plans.start_date')}
              required
              value={startDate}
              onChange={setStartDate}
              error={errors.start_date}
              minimumDate={
                next && member.membership ? addDays(parseISODate(member.membership.end_date), 1) : undefined
              }
              note={
                next && member.membership
                  ? t('plans.end_follows_after', { date: formatDate(member.membership.end_date) })
                  : t('plans.end_follows')
              }
            />
            <TextField
              label={t('plans.discount_label')}
              icon="money"
              placeholder="0"
              keyboardType="decimal-pad"
              value={discount}
              onChangeText={(text) => setDiscount(text.replace(/[^\d.]/g, ''))}
              error={errors.discount}
              hint={{ text: t('plans.discount_on', { amount: formatMoney(membership.amount) }), tone: 'muted' }}
            />
          </>
        )}
      </Card>
      <Button title={t('common.save')} icon="check" loading={saving} onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.three - 4,
    borderRadius: Radius.md,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  error: {
    fontSize: 13,
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
  },
  flex: {
    flex: 1,
  },
});
