import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError, type AccountAdmin, type AccountAdminInput, type SignupInput } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { useT } from '@/lib/i18n';
import { isValidMobile, MOBILE_ERROR } from '@/lib/mobile';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AdminFormProps =
  | { accountAdmin?: undefined; onSubmit: (input: SignupInput) => Promise<void> }
  | {
      /** The admin being edited. */
      accountAdmin: AccountAdmin;
      /** Hides the login access switch, since admins can't block themselves. */
      isSelf: boolean;
      onSubmit: (input: AccountAdminInput) => Promise<void>;
      /** Removes them from this business; not offered for yourself or the owner. */
      onRemove: () => Promise<void>;
      /** Sets a new password for them (e.g. they forgot it); not offered for yourself or the owner. */
      onSetPassword: (password: string) => Promise<void>;
    };

/** Add an admin (a new login) or edit one's details and access to this business. */
export function AdminForm(props: AdminFormProps) {
  const theme = useTheme();
  const t = useT();
  const editing = props.accountAdmin;

  const [values, setValues] = useState({
    full_name: editing?.admin.full_name ?? '',
    mobile_no: editing?.admin.mobile_no ?? '',
    email: editing?.admin.email ?? '',
    password: '',
  });
  const [hasAccess, setHasAccess] = useState(editing?.is_active ?? true);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const canRemove = props.accountAdmin && !props.isSelf && props.accountAdmin.role !== 'OWNER';

  async function remove() {
    if (!props.accountAdmin) return;
    const name = props.accountAdmin.admin.full_name;
    const ok = await confirm(t('admins.remove_title', { name }), t('admins.remove_message', { name }), t('common.remove'));
    if (!ok) return;
    setFormError('');
    setRemoving(true);
    try {
      await props.onRemove();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setFormError(e.message);
      setRemoving(false);
    }
  }

  function update(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const input = {
      full_name: values.full_name.trim(),
      mobile_no: values.mobile_no.trim(),
      email: values.email.trim().toLowerCase(),
    };
    const nextErrors: Record<string, string> = {};
    if (!input.full_name) nextErrors.full_name = t('admins.full_name_required');
    if (!isValidMobile(input.mobile_no)) nextErrors.mobile_no = t(MOBILE_ERROR);
    if (!EMAIL_PATTERN.test(input.email)) nextErrors.email = t('admins.email_invalid');
    if (!editing && values.password.length < 8) nextErrors.password = t('admins.password_short');
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (props.accountAdmin) {
        // Send only what changed.
        const changes: AccountAdminInput = {};
        for (const key of ['full_name', 'mobile_no', 'email'] as const) {
          if (input[key] !== props.accountAdmin.admin[key]) changes[key] = input[key];
        }
        if (hasAccess !== props.accountAdmin.is_active) changes.is_active = hasAccess;
        await props.onSubmit(changes);
      } else {
        await props.onSubmit({ ...input, password: values.password });
      }
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors(e.fieldErrors);
      setFormError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setSubmitting(false);
    }
  }

  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChangeText: (text: string) => update(name, text),
    error: errors[name],
  });

  return (
    <Screen>
      {!editing ? (
        <Card
          title={t('admins.add_title')}
          subtitle={t('admins.add_subtitle')}
          tone="accent"
        />
      ) : null}

      {formError ? <ErrorBanner message={formError} /> : null}

      <Card title={t('admins.details')}>
        <TextField label={t('common.name')} required icon="person" placeholder={t('admins.full_name_placeholder')} autoCapitalize="words" {...field('full_name')} />
        <TextField
          label={t('admins.mobile_label')}
          required
          icon="phone"
          placeholder="9876543210"
          keyboardType="number-pad"
          maxLength={15}
          {...field('mobile_no')}
          onChangeText={(text) => update('mobile_no', text.replace(/\D/g, ''))}
        />
        <TextField
          label={t('common.email')}
          required
          icon="mail"
          placeholder="name@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          {...field('email')}
        />
        {!editing ? (
          <TextField
            label={t('admins.password')}
            required
            icon="lock"
            password
            placeholder={t('admins.password_placeholder')}
            autoCapitalize="none"
            autoComplete="new-password"
            {...field('password')}
          />
        ) : null}

        {props.accountAdmin && !props.isSelf ? (
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={[styles.label, { color: theme.text }]}>{t('admins.login_access')}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>
                {t('admins.login_access_hint')}
              </Text>
            </View>
            <Switch
              value={hasAccess}
              onValueChange={setHasAccess}
              trackColor={{ true: theme.primary, false: theme.border }}
              thumbColor={theme.onPrimary}
            />
          </View>
        ) : null}
      </Card>

      <Button title={editing ? t('admins.save_changes') : t('admins.add_admin')} loading={submitting} onPress={submit} />
      {canRemove && props.accountAdmin ? <SetPasswordCard onSetPassword={props.onSetPassword} /> : null}
      {canRemove ? (
        <Button title={t('admins.remove_from_business')} variant="destructive" loading={removing} onPress={remove} />
      ) : null}
    </Screen>
  );
}

/** For an admin who forgot their password: the owner sets a new one and tells them. */
function SetPasswordCard({ onSetPassword }: { onSetPassword: (password: string) => Promise<void> }) {
  const theme = useTheme();
  const t = useT();
  const [values, setValues] = useState({ next: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  function update(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function save() {
    const nextErrors: Record<string, string> = {};
    if (values.next.length < 8) nextErrors.next = t('admins.password_short');
    if (values.confirm !== values.next) nextErrors.confirm = t('admins.password_mismatch');
    setErrors(nextErrors);
    setMessage(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await onSetPassword(values.next);
      setValues({ next: '', confirm: '' });
      setMessage({ text: t('admins.password_updated'), success: true });
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors({ next: e.fieldErrors.new_password });
      if (e.message) setMessage({ text: e.message, success: false });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title={t('admins.set_password_title')} subtitle={t('admins.set_password_subtitle')}>
      {message ? (
        message.success ? (
          <Text style={[styles.hint, { color: theme.success }]}>{message.text}</Text>
        ) : (
          <ErrorBanner message={message.text} />
        )
      ) : null}
      <TextField
        label={t('admins.new_password')}
        icon="lock"
        password
        placeholder={t('admins.password_placeholder')}
        autoCapitalize="none"
        autoComplete="new-password"
        value={values.next}
        onChangeText={(text) => update('next', text)}
        error={errors.next}
      />
      <TextField
        label={t('admins.confirm_password')}
        icon="lock"
        password
        placeholder={t('admins.confirm_password_placeholder')}
        autoCapitalize="none"
        autoComplete="new-password"
        value={values.confirm}
        onChangeText={(text) => update('confirm', text)}
        error={errors.confirm}
      />
      <Button title={t('admins.set_password')} variant="secondary" icon="lock" loading={saving} onPress={save} />
    </Card>
  );
}

const styles = StyleSheet.create({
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
