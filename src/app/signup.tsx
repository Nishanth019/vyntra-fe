import { useRef, useState } from 'react';
import { TextInput } from 'react-native';

import { AuthLayout } from '@/components/auth-layout';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TextField } from '@/components/ui/text-field';
import { trackSignUp } from '@/lib/analytics';
import { api, ApiError, type SignupInput } from '@/lib/api';
import { getLanguage, useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { isValidMobile, MOBILE_ERROR } from '@/lib/mobile';

type Fields = keyof SignupInput;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values: SignupInput, t: (key: string) => string) {
  const errors: Partial<Record<Fields, string>> = {};
  if (!values.full_name) errors.full_name = t('auth.full_name_required');
  if (!isValidMobile(values.mobile_no)) errors.mobile_no = t(MOBILE_ERROR);
  if (!EMAIL_PATTERN.test(values.email)) errors.email = t('auth.email_invalid');
  if (values.password.length < 8) errors.password = t('auth.password_short');
  return errors;
}

export default function SignupScreen() {
  const { signIn } = useSession();
  const t = useT();
  const mobileRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [values, setValues] = useState<SignupInput>({ full_name: '', mobile_no: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field: Fields, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    const input: SignupInput = {
      full_name: values.full_name.trim(),
      mobile_no: values.mobile_no.trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
    };
    const nextErrors = validate(input, t);

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const session = await api.signup({ ...input, language: getLanguage() });
      trackSignUp();
      await signIn(session);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setErrors(error.fieldErrors);
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={t('auth.signup_title')}
      subtitle={t('auth.signup_subtitle')}
      footer={{ prompt: t('auth.have_account'), linkLabel: t('auth.login_button'), href: '/login' }}>
      {formError ? <ErrorBanner message={formError} /> : null}

      <TextField
        label={t('auth.full_name')}
        icon="person"
        placeholder={t('auth.full_name_placeholder')}
        value={values.full_name}
        onChangeText={(text) => update('full_name', text)}
        error={errors.full_name}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => mobileRef.current?.focus()}
      />
      <TextField
        ref={mobileRef}
        label={t('common.mobile')}
        icon="phone"
        placeholder="9876543210"
        value={values.mobile_no}
        onChangeText={(text) => update('mobile_no', text.replace(/\D/g, ''))}
        error={errors.mobile_no}
        maxLength={15}
        autoComplete="tel"
        textContentType="telephoneNumber"
        keyboardType="number-pad"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
        label={t('common.email')}
        icon="mail"
        placeholder="you@example.com"
        value={values.email}
        onChangeText={(text) => update('email', text)}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label={t('auth.password')}
        icon="lock"
        placeholder={t('auth.password_placeholder')}
        password
        value={values.password}
        onChangeText={(text) => update('password', text)}
        error={errors.password}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <Button title={t('auth.signup_button')} trailingIcon="arrowRight" loading={submitting} onPress={submit} />
    </AuthLayout>
  );
}
