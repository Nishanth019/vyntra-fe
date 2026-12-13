import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, type MembershipPlan, type MembershipPlanInput } from '@/lib/api';
import { durationUnitName, formatDuration, formatMoney } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { FieldError } from '@/components/ui/field-error';

const fetchDurationTypes = () => api.durationTypes().then(({ results }) => results);

type PlanFormProps = {
  /** The plan being edited; omit to create a new one. */
  plan?: MembershipPlan;
  /** Saves the plan. Throw an ApiError to show its messages on the form. */
  onSubmit: (input: MembershipPlanInput) => Promise<void>;
};

export function PlanForm({ plan, onSubmit }: PlanFormProps) {
  const theme = useTheme();
  const t = useT();
  const { data: durationTypes, error: loadError, retry } = useResource(fetchDurationTypes);

  const [name, setName] = useState(plan?.name ?? '');
  const [amount, setAmount] = useState(plan ? String(Number(plan.amount)) : '');
  const [durationTypeId, setDurationTypeId] = useState<number | null>(plan?.duration_type.id ?? null);
  const [durationValue, setDurationValue] = useState(plan ? String(plan.duration_value) : '1');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [isActive, setIsActive] = useState(plan?.is_active ?? true);

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!durationTypes) return <LoadingState error={loadError} onRetry={retry} />;

  // New plans default to monthly.
  const selectedType =
    durationTypes.find((type) => type.id === durationTypeId) ??
    durationTypes.find((type) => type.code === 'MONTH') ??
    durationTypes[0];

  async function submit() {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = t('plans.name_required');
    if (amount.trim() === '' || !(Number(amount) >= 0)) nextErrors.amount = t('plans.price_required');
    if (!/^\d+$/.test(durationValue) || Number(durationValue) < 1) nextErrors.duration_value = t('plans.duration_min');
    if (!selectedType) nextErrors.duration_type_id = t('plans.duration_required');

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        amount: Number(amount).toFixed(2),
        duration_type_id: selectedType.id,
        duration_value: Number(durationValue),
        description: description.trim(),
        ...(plan ? { is_active: isActive } : {}),
      });
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setSubmitting(false);
    }
  }

  const preview =
    selectedType && Number(durationValue) >= 1 && amount
      ? t('plans.preview', { duration: formatDuration(Number(durationValue), selectedType), amount: formatMoney(amount || 0) })
      : null;

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}

      <Card title={t('plans.details')} subtitle={preview ?? t('plans.details_hint')}>
        <TextField
          label={t('plans.name_label')}
          required
          icon="badge"
          placeholder={t('plans.name_placeholder')}
          autoCapitalize="words"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setErrors((current) => ({ ...current, name: undefined }));
          }}
          error={errors.name}
        />
        <TextField
          label={t('plans.amount_label')}
          required
          icon="money"
          placeholder="0"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={(text) => {
            setAmount(text.replace(/[^\d.]/g, ''));
            setErrors((current) => ({ ...current, amount: undefined }));
          }}
          error={errors.amount}
        />

        <View style={styles.durationHeader}>
          <Text style={[styles.label, { color: theme.text }]}>{t('plans.duration_type')}</Text>
        </View>
        <View style={styles.chips}>
          {durationTypes.map((type) => (
            <View key={type.id} style={styles.chip}>
              <Chip label={durationUnitName(type)} selected={type.id === selectedType?.id} onPress={() => setDurationTypeId(type.id)} />
            </View>
          ))}
        </View>
        <FieldError message={errors.duration_type_id} />
        <TextField
          label={t('plans.duration_value', { unit: selectedType ? durationUnitName(selectedType) : t('plans.units') })}
          required
          icon="hourglass"
          keyboardType="number-pad"
          maxLength={4}
          value={durationValue}
          onChangeText={(text) => {
            setDurationValue(text.replace(/\D/g, ''));
            setErrors((current) => ({ ...current, duration_value: undefined }));
          }}
          error={errors.duration_value}
        />

        <TextField
          label={t('plans.description')}
          icon="document"
          placeholder={t('plans.description_placeholder')}
          multiline
          value={description}
          onChangeText={setDescription}
          error={errors.description}
        />

        {plan ? (
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={[styles.label, { color: theme.text }]}>{t('plans.active')}</Text>
              <Text style={[styles.switchHint, { color: theme.textSecondary }]}>
                {t('plans.inactive_hint')}
              </Text>
            </View>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ true: theme.primary, false: theme.border }}
              thumbColor={theme.onPrimary}
            />
          </View>
        ) : null}
      </Card>

      <Button title={plan ? t('plans.save_changes') : t('plans.submit')} loading={submitting} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  durationHeader: {
    marginBottom: -Spacing.two,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  chip: {
    flex: 1,
  },
  error: {
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  switchHint: {
    fontSize: 13,
    marginTop: 2,
  },
});
