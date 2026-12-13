import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { WhatsAppSummaryCard } from '@/components/whatsapp-summary-card';
import { LoadingState } from '@/components/ui/states';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, type NotificationSettings } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useT } from '@/lib/i18n';
import { registerForPush } from '@/lib/push';

/** `title` and `detail` are keys for t(). */
const OPTIONS: { key: keyof NotificationSettings; title: string; detail: string }[] = [
  { key: 'morning_summary', title: 'notifications.morning_title', detail: 'notifications.morning_detail' },
  { key: 'expiry_reminders', title: 'notifications.expiry_title', detail: 'notifications.expiry_detail' },
  { key: 'expired_followups', title: 'notifications.expired_title', detail: 'notifications.expired_detail' },
  { key: 'dues_reminders', title: 'notifications.dues_title', detail: 'notifications.dues_detail' },
  { key: 'no_show_alerts', title: 'notifications.no_show_title', detail: 'notifications.no_show_detail' },
  { key: 'birthday_alerts', title: 'notifications.birthday_title', detail: 'notifications.birthday_detail' },
  { key: 'activity_alerts', title: 'notifications.activity_title', detail: 'notifications.activity_detail' },
  { key: 'evening_summary', title: 'notifications.evening_title', detail: 'notifications.evening_detail' },
];

export default function NotificationSettingsScreen() {
  const theme = useTheme();
  const { account } = useBusiness();
  const t = useT();

  const fetchSettings = useCallback(() => api.notificationSettings(account.id), [account.id]);
  const { data: settings, setData, error, retry } = useResource(fetchSettings);

  if (!settings) return <LoadingState error={error} onRetry={retry} />;

  function toggle(key: keyof NotificationSettings, value: boolean) {
    setData({ ...settings!, [key]: value });
    api.updateNotificationSettings(account.id, { [key]: value }).then(setData, () => {
      setData({ ...settings!, [key]: !value });
    });
  }

  return (
    <Screen subtitle={t('notifications.settings_subtitle')}>
      <Card>
        {OPTIONS.map((option) => (
          <View key={option.key} style={styles.row}>
            <View style={styles.text}>
              <Text style={[styles.title, { color: theme.text }]}>{t(option.title)}</Text>
              <Text style={[styles.detail, { color: theme.textSecondary }]}>{t(option.detail)}</Text>
            </View>
            <Switch
              value={settings[option.key]}
              onValueChange={(value) => toggle(option.key, value)}
              trackColor={{ true: theme.primary, false: theme.border }}
              thumbColor={theme.onPrimary}
              accessibilityLabel={t(option.title)}
            />
          </View>
        ))}
      </Card>
      <WhatsAppSummaryCard key={account.id} businessId={account.id} />
      <TestPush />
    </Screen>
  );
}

/** Registers this phone (if needed) and sends it a test push, showing why when it can't. */
function TestPush() {
  const theme = useTheme();
  const t = useT();
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    setSending(true);
    setResult(null);
    try {
      const { problem } = await registerForPush();
      if (problem) {
        setResult({ ok: false, text: problem });
        return;
      }
      await api.sendTestPush();
      setResult({ ok: true, text: t('notifications.test_sent') });
    } catch (e) {
      setResult({ ok: false, text: t('notifications.test_failed', { error: e instanceof Error ? e.message : String(e) }) });
    } finally {
      setSending(false);
    }
  }

  return (
    <Card title={t('notifications.test_title')} subtitle={t('notifications.test_subtitle')}>
      <Button title={t('notifications.test_button')} icon="bell" variant="secondary" loading={sending} onPress={send} />
      {result ? (
        <Text style={[styles.detail, { color: result.ok ? theme.success : theme.danger }]}>{result.text}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  detail: {
    fontSize: 13,
    lineHeight: 18,
  },
});
