import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, type Staff, type StaffInput } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useT } from '@/lib/i18n';
import { isValidMobile, MOBILE_ERROR } from '@/lib/mobile';
import { isPg } from '@/lib/pg';

// Quick picks (keys); any other role can be typed in. A pick saves the word as shown, like a typed role.
const GYM_ROLES = ['staff.role_trainer', 'staff.role_front_desk', 'staff.role_manager', 'staff.role_housekeeping'];
const PG_ROLES = ['staff.role_warden', 'staff.role_cook', 'staff.role_cleaner', 'staff.role_security'];

const FIELDS = ['employee_code', 'first_name', 'last_name', 'phone', 'email', 'role', 'salary'] as const;
type Field = (typeof FIELDS)[number];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type StaffFormProps = {
  /** The staff member being edited; omit to add a new one. */
  staff?: Staff;
  /** Saves the changed fields. Throw an ApiError to show its messages on the form. */
  onSubmit: (input: StaffInput) => Promise<void>;
};

export function StaffForm({ staff, onSubmit }: StaffFormProps) {
  const theme = useTheme();
  const t = useT();
  const ROLES = isPg(useBusiness().account) ? PG_ROLES : GYM_ROLES;
  const initial = Object.fromEntries(
    FIELDS.map((field) => [field, field === 'salary' && staff?.salary ? String(Number(staff.salary)) : (staff?.[field] ?? '')]),
  ) as Record<Field, string>;

  const [values, setValues] = useState(initial);
  const [isActive, setIsActive] = useState(staff?.is_active ?? true);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const trimmed = Object.fromEntries(FIELDS.map((field) => [field, values[field].trim()])) as Record<Field, string>;
    trimmed.email = trimmed.email.toLowerCase();

    const nextErrors: Partial<Record<Field, string>> = {};
    if (!trimmed.employee_code) nextErrors.employee_code = t('staff.employee_id_required');
    if (!trimmed.first_name) nextErrors.first_name = t('staff.first_name_required');
    if (trimmed.phone && !isValidMobile(trimmed.phone)) nextErrors.phone = t(MOBILE_ERROR);
    if (trimmed.email && !EMAIL_PATTERN.test(trimmed.email)) nextErrors.email = t('staff.email_invalid');
    if (trimmed.salary && !(Number(trimmed.salary) >= 0)) nextErrors.salary = t('staff.salary_invalid');
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    // New: send what's filled in. Edit: send only what changed.
    const input: StaffInput = {};
    for (const field of FIELDS) {
      if (field === 'salary') continue;
      if (staff ? trimmed[field] !== initial[field] : trimmed[field]) input[field] = trimmed[field];
    }
    if (staff ? trimmed.salary !== initial.salary : trimmed.salary) {
      input.salary = trimmed.salary ? Number(trimmed.salary).toFixed(2) : null;
    }
    if (staff && isActive !== staff.is_active) input.is_active = isActive;

    setSubmitting(true);
    try {
      await onSubmit(input);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name: Field) => ({
    value: values[name],
    onChangeText: (text: string) => update(name, text),
    error: errors[name],
  });

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}

      <Card title={t('staff.details')}>
        <TextField
          label={t('staff.employee_id')}
          required
          icon="badge"
          placeholder={t('staff.employee_id_placeholder')}
          autoCapitalize="characters"
          {...field('employee_code')}
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('staff.first_name')} required placeholder={t('staff.first_name_placeholder')} autoCapitalize="words" {...field('first_name')} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('staff.last_name')} placeholder={t('staff.last_name_placeholder')} autoCapitalize="words" {...field('last_name')} />
          </View>
        </View>
        <TextField
          label={t('staff.mobile_label')}
          icon="phone"
          placeholder={t('common.mobile')}
          keyboardType="phone-pad"
          maxLength={16}
          {...field('phone')}
          onChangeText={(text) => update('phone', text.replace(/[^\d+]/g, ''))}
        />
        <TextField
          label={t('common.email')}
          icon="mail"
          placeholder="name@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          {...field('email')}
        />
        <TextField
          label={t('staff.monthly_salary')}
          icon="rupee"
          placeholder={t('common.optional')}
          keyboardType="decimal-pad"
          {...field('salary')}
          onChangeText={(text) => update('salary', text.replace(/[^\d.]/g, ''))}
        />
      </Card>

      <Card title={t('staff.role')} subtitle={t('staff.role_hint')}>
        <View style={styles.roles}>
          {ROLES.map((key) => {
            const role = t(key);
            return (
              <View key={key} style={styles.role}>
                <Chip
                  label={role}
                  selected={values.role === role}
                  onPress={() => update('role', values.role === role ? '' : role)}
                />
              </View>
            );
          })}
        </View>
        <TextField label={t('staff.role')} hideLabel placeholder={t('staff.role_placeholder')} autoCapitalize="words" {...field('role')} />

        {staff ? (
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={[styles.label, { color: theme.text }]}>{t('staff.active')}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('staff.active_hint')}</Text>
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

      <Button title={staff ? t('staff.save_changes') : t('staff.add_staff')} loading={submitting} onPress={submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
  },
  flex: {
    flex: 1,
  },
  roles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  role: {
    flexBasis: '47%',
    flexGrow: 1,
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
