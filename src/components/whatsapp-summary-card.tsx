import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import {
  buildUpdate,
  displayPhone,
  fieldPhone,
  phoneEdited,
  saveError,
  showCard,
  shownSwitches,
  statusMessage,
  type Switch as SwitchKey,
} from '@/lib/owner-whatsapp';

/** `title` is a key for t(). */
const SWITCHES: { key: SwitchKey; title: string }[] = [
  { key: 'morning', title: 'notifications.wa_morning' },
  { key: 'evening', title: 'notifications.wa_evening' },
];

/**
 * The owner's daily summary on their own WhatsApp. Hidden until the server says it's available, and
 * against older servers (the call fails). Render it with `key={businessId}` so a business switch starts fresh.
 */
export function WhatsAppSummaryCard({ businessId }: { businessId: number }) {
  const theme = useTheme();
  const t = useT();
  const fetcher = useCallback(() => api.getOwnerWhatsApp(businessId), [businessId]);
  // Reloads on focus too, so "On." shows after the owner taps "Yes, it's me" in WhatsApp and comes back.
  const { data: settings, setData } = useResource(fetcher);
  // What the owner typed; null = show the saved number.
  const [field, setField] = useState<string | null>(null);
  // Switches as just tapped, shown while the save is on its way.
  const [pending, setPending] = useState<Record<SwitchKey, boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [message, setMessage] = useState('');
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  if (!settings || !showCard(settings)) return null;

  const text = field ?? fieldPhone(settings.phone);
  const switches = pending ?? shownSwitches(settings);
  const status = statusMessage(settings);
  const statusColor = status && { success: theme.success, warning: theme.warning, muted: theme.textSecondary }[status.tone];

  async function save(change?: { key: SwitchKey; value: boolean }) {
    if (!settings || saving) return;
    setMessage('');
    const update = buildUpdate(settings, text, change);
    if (update.error !== undefined) {
      setFieldError(update.error);
      return;
    }
    if (!update.body) return;
    setFieldError('');
    setSaving(true);
    if (change) setPending({ ...switches, [change.key]: change.value });
    try {
      const result = await api.updateOwnerWhatsApp(businessId, update.body);
      if (!mounted.current) return;
      setData(result);
      if (update.body.phone !== undefined) setField(null);
    } catch (e) {
      if (!mounted.current) return;
      const problem = saveError(e);
      setFieldError(problem.field ?? '');
      setMessage(problem.message ?? '');
    } finally {
      if (mounted.current) {
        setPending(null);
        setSaving(false);
      }
    }
  }

  return (
    <Card title={t('notifications.wa_title')} subtitle={t('notifications.wa_subtitle')}>
      {settings.can_edit ? (
        <View style={styles.phone}>
          <Text style={[styles.title, { color: theme.text }]}>{t('notifications.wa_number')}</Text>
          <View style={styles.phoneRow}>
            <View style={styles.field}>
              <TextField
                label={t('notifications.wa_number')}
                hideLabel
                icon="phone"
                value={text}
                onChangeText={(value) => {
                  setField(value);
                  setFieldError('');
                }}
                placeholder={t('notifications.wa_placeholder')}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
                maxLength={16}
                onSubmitEditing={() => save()}
                error={fieldError && t(fieldError)}
              />
            </View>
            {/* Next to the field, so it stays in view above the keyboard on small phones. */}
            <Button
              title={t('common.save')}
              variant="secondary"
              style={styles.save}
              loading={saving && !pending}
              disabled={saving || !phoneEdited(settings, text)}
              onPress={() => save()}
            />
          </View>
        </View>
      ) : (
        <Text style={[styles.title, { color: theme.text }]}>
          {settings.phone ? displayPhone(settings.phone) : t('notifications.wa_no_number')}
        </Text>
      )}

      {SWITCHES.map((option) => (
        <View key={option.key} style={styles.row}>
          <Text style={[styles.title, styles.text, { color: theme.text }]}>{t(option.title)}</Text>
          <Switch
            value={switches[option.key]}
            disabled={!settings.can_edit || saving}
            onValueChange={(value) => save({ key: option.key, value })}
            trackColor={{ true: theme.primary, false: theme.border }}
            thumbColor={theme.onPrimary}
            accessibilityLabel={t('notifications.wa_switch_label', { title: t(option.title) })}
          />
        </View>
      ))}

      {status ? <Text style={[styles.detail, { color: statusColor ?? theme.textSecondary }]}>{status.text}</Text> : null}
      {settings.can_edit ? null : (
        <Text style={[styles.detail, { color: theme.textSecondary }]}>{t('notifications.wa_owner_only')}</Text>
      )}
      {message ? <Text style={[styles.detail, { color: theme.danger }]}>{message}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  phone: {
    gap: Spacing.two,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
  },
  save: {
    minWidth: 76,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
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
