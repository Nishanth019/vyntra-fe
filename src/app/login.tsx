import { useRef, useState } from 'react';
import { TextInput } from 'react-native';

import { AuthLayout } from '@/components/auth-layout';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TextField } from '@/components/ui/text-field';
import { api, ApiError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

type Fields = 'login' | 'password';

export default function LoginScreen() {
  const { signIn } = useSession();
  const t = useT();
  const passwordRef = useRef<TextInput>(null);

  const [values, setValues] = useState<Record<Fields, string>>({ login: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field: Fields, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const login = values.login.trim();
    const nextErrors: Partial<Record<Fields, string>> = {};
    if (!login) nextErrors.login = t('auth.login_required');
    if (!values.password) nextErrors.password = t('auth.password_required');

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await signIn(await api.login(login, values.password));
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setErrors(error.fieldErrors);
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={t('auth.login_title')}
      subtitle={t('auth.login_subtitle')}
      footer={{ prompt: t('auth.new_here'), linkLabel: t('auth.create_account_link'), href: '/signup' }}>
      {formError ? <ErrorBanner message={formError} /> : null}

      <TextField
        label={t('auth.login_field')}
        hideLabel
        icon="mail"
        placeholder={t('auth.login_field')}
        value={values.login}
        onChangeText={(text) => update('login', text)}
        error={errors.login}
        autoCapitalize="none"
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label={t('auth.password')}
        hideLabel
        icon="lock"
        placeholder={t('auth.password')}
        password
        value={values.password}
        onChangeText={(text) => update('password', text)}
        error={errors.password}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <Button title={t('auth.login_button')} trailingIcon="arrowRight" loading={submitting} onPress={submit} />
    </AuthLayout>
  );
}
