import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MemberPicker } from '@/components/member-picker';
import { membershipStatus, StatusPill } from '@/components/status-pill';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, type Member } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { addDays, daysUntil, formatLongDate, isValidISODate, toISODate } from '@/lib/dates';
import { memberName } from '@/lib/format';
import { useT } from '@/lib/i18n';

const MAX_PAST_DAYS = 30;

export default function MarkAttendanceScreen() {
  const theme = useTheme();
  const t = useT();
  const { account } = useBusiness();
  const params = useLocalSearchParams<{ memberId?: string }>();

  const today = toISODate(new Date());
  const yesterday = toISODate(addDays(new Date(), -1));

  const [member, setMember] = useState<Member | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<{ member?: string; date?: string }>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-select the member when opened from their profile.
  useEffect(() => {
    if (!params.memberId) return;
    api.member(account.id, Number(params.memberId)).then(setMember, () => {});
  }, [account.id, params.memberId]);

  function pickDate(value: string) {
    setDate(value);
    setErrors((current) => ({ ...current, date: undefined }));
  }

  async function submit() {
    const nextErrors: typeof errors = {};
    if (!member) nextErrors.member = t('attendance.select_member');
    if (!isValidISODate(date)) nextErrors.date = t('attendance.choose_date');
    else if (date > today) nextErrors.date = t('attendance.future_date');
    else if (-daysUntil(date) > MAX_PAST_DAYS) nextErrors.date = t('attendance.past_limit', { count: MAX_PAST_DAYS });
    setErrors(nextErrors);
    setFormError('');
    if (!member || Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await api.markAttendance(account.id, {
        member_id: member.id,
        attendance_date: date,
        // Today records the check-in time now; a past day has no known time.
        ...(date === today ? {} : { check_in_time: null }),
      });
      router.back();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setErrors({ member: e.fieldErrors.member_id, date: e.fieldErrors.attendance_date });
      setFormError(e.message);
      setSubmitting(false);
    }
  }

  const status = member ? membershipStatus(member) : null;

  return (
    <Screen>
      {formError ? <ErrorBanner message={formError} /> : null}

      <Card title={t('attendance.details')}>
        <SelectField
          label={t('attendance.member_name')}
          icon="search"
          placeholder={t('attendance.member_placeholder')}
          value={member ? `${memberName(member)} (#${member.member_code})` : undefined}
          error={errors.member}
          onPress={() => setPickerOpen(true)}
        />
        {status ? (
          <View style={styles.status}>
            <Text style={[styles.label, { color: theme.text }]}>{t('attendance.status')}</Text>
            <StatusPill {...status} />
          </View>
        ) : null}

        {status && status.tone === 'danger' ? (
          <Text style={[styles.note, { color: theme.danger }]}>
            {t('attendance.expired_note')}
          </Text>
        ) : null}

        <View style={styles.dates}>
          <Text style={[styles.label, { color: theme.text }]}>{t('attendance.date_label')}</Text>
          <View style={styles.chips}>
            <View style={styles.flex}>
              <Chip label={t('common.today')} selected={date === today} onPress={() => pickDate(today)} />
            </View>
            <View style={styles.flex}>
              <Chip label={t('common.yesterday')} selected={date === yesterday} onPress={() => pickDate(yesterday)} />
            </View>
          </View>
          <DateField
            label={t('attendance.pick_date')}
            value={date}
            onChange={pickDate}
            error={errors.date}
            maximumDate={new Date()}
          />
          {isValidISODate(date) ? (
            <Text style={[styles.note, { color: theme.textSecondary }]}>{formatLongDate(date)}</Text>
          ) : null}
        </View>

        <View style={styles.infoRow}>
          <Icon name="info" color={theme.textSecondary} size={16} />
          <Text style={[styles.note, styles.flex, { color: theme.textSecondary }]}>
            {t('attendance.past_info', { count: MAX_PAST_DAYS })}
          </Text>
        </View>
      </Card>

      <Button title={t('attendance.mark_button')} icon="check" loading={submitting} onPress={submit} />

      <MemberPicker
        visible={pickerOpen}
        activeOnly
        onClose={() => setPickerOpen(false)}
        onSelect={(selected) => {
          setMember(selected);
          setErrors((current) => ({ ...current, member: undefined }));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  dates: {
    gap: Spacing.two + 2,
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
