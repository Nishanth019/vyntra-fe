import { router } from 'expo-router';
import { useCallback, useState } from 'react';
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
import { api, ApiError, type PgSettings } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useT } from '@/lib/i18n';

/** `label` is a words key. */
const TYPES: { value: PgSettings['property_type']; label: string }[] = [
  { value: 'PG', label: 'rooms.settings_type_pg' },
  { value: 'HOSTEL', label: 'rooms.settings_type_hostel' },
  { value: 'COLIVING', label: 'rooms.settings_type_coliving' },
];

/** `label` is a words key. */
const GENDERS: { value: PgSettings['gender']; label: string }[] = [
  { value: 'MALE', label: 'rooms.settings_boys' },
  { value: 'FEMALE', label: 'rooms.settings_girls' },
  { value: 'COED', label: 'rooms.settings_coed' },
];

export default function PgSettingsScreen() {
  const { account } = useBusiness();
  const fetchSettings = useCallback(() => api.pgSettings(account.id), [account.id]);
  const { data, error, retry } = useResource(fetchSettings);
  if (!data) return <LoadingState error={error} onRetry={retry} />;
  return <SettingsForm settings={data} />;
}

function SettingsForm({ settings }: { settings: PgSettings }) {
  const theme = useTheme();
  const t = useT();
  const { account } = useBusiness();
  const [values, setValues] = useState({
    property_type: settings.property_type,
    gender: settings.gender,
    prorate_first_bill: settings.prorate_first_bill,
    notice_period_days: String(settings.notice_period_days),
    upi_id: settings.upi_id ?? '',
    house_rules: settings.house_rules ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));

  async function submit() {
    const days = Number(values.notice_period_days);
    if (!Number.isInteger(days) || days < 0 || days > 365) {
      setErrors({ notice_period_days: t('rooms.settings_notice_invalid') });
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      await api.updatePgSettings(account.id, {
        property_type: values.property_type,
        gender: values.gender,
        prorate_first_bill: values.prorate_first_bill,
        notice_period_days: days,
        upi_id: values.upi_id.trim() || null,
        house_rules: values.house_rules.trim() || null,
      });
      router.back();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}
      <Card title={t('rooms.settings_your_pg')}>
        <View style={styles.row}>
          {TYPES.map((type) => (
            <View key={type.value} style={styles.flex}>
              <Chip label={t(type.label)} selected={values.property_type === type.value} onPress={() => set({ property_type: type.value })} />
            </View>
          ))}
        </View>
        <View style={styles.row}>
          {GENDERS.map((gender) => (
            <View key={gender.value} style={styles.flex}>
              <Chip label={t(gender.label)} selected={values.gender === gender.value} onPress={() => set({ gender: gender.value })} />
            </View>
          ))}
        </View>
      </Card>

      <Card title={t('rooms.settings_rent')}>
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={[styles.label, { color: theme.text }]}>{t('rooms.settings_prorate')}</Text>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              {t('rooms.settings_prorate_hint')}
            </Text>
          </View>
          <Switch
            value={values.prorate_first_bill}
            onValueChange={(prorate_first_bill) => set({ prorate_first_bill })}
            trackColor={{ true: theme.primary, false: theme.border }}
            thumbColor={theme.onPrimary}
          />
        </View>
        <TextField
          label={t('rooms.settings_notice')}
          icon="calendar"
          keyboardType="number-pad"
          maxLength={3}
          value={values.notice_period_days}
          onChangeText={(text) => set({ notice_period_days: text.replace(/\D/g, '') })}
          error={errors.notice_period_days}
        />
        <TextField
          label={t('rooms.settings_upi')}
          icon="qr"
          placeholder={t('rooms.settings_upi_placeholder')}
          autoCapitalize="none"
          value={values.upi_id}
          onChangeText={(upi_id) => set({ upi_id })}
          error={errors.upi_id}
        />
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          {t('rooms.settings_upi_hint')}
        </Text>
      </Card>

      <Card title={t('rooms.settings_house_rules')} subtitle={t('rooms.settings_house_rules_hint')}>
        <TextField
          label={t('rooms.settings_house_rules')}
          hideLabel
          multiline
          placeholder={t('rooms.settings_house_rules_placeholder')}
          maxLength={5000}
          value={values.house_rules}
          onChangeText={(house_rules) => set({ house_rules })}
        />
      </Card>

      {/* Repeated by the button: on a long form the one at the top is out of sight. */}
      {formError ? <ErrorBanner message={formError} /> : null}
      <Button title={t('common.save')} icon="check" loading={submitting} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    marginTop: 2,
  },
});
