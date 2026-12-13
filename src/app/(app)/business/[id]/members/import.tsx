import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError, type MemberImportResult, type UploadFile } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useT } from '@/lib/i18n';
import { MEMBER_IMPORT_TEMPLATE_URL } from '@/lib/links';

const FILE_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

/** Bring a gym's existing members in from Excel or CSV: check the file first, then import the good rows. */
export default function ImportMembersScreen() {
  const theme = useTheme();
  const t = useT();
  const { account } = useBusiness();

  const [file, setFile] = useState<UploadFile | null>(null);
  const [check, setCheck] = useState<MemberImportResult | null>(null);
  const [done, setDone] = useState<MemberImportResult | null>(null);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [error, setError] = useState('');

  async function chooseFile() {
    const picked = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    const upload = { uri: asset.uri, name: asset.name, mimeType: asset.mimeType, file: asset.file };
    setFile(upload);
    setCheck(null);
    setDone(null);
    setError('');
    setBusy('checking');
    try {
      setCheck(await api.importMembers(account.id, upload, true));
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setBusy(null);
    }
  }

  async function importGoodRows() {
    if (!file) return;
    setError('');
    setBusy('importing');
    try {
      setDone(await api.importMembers(account.id, file, false));
      setCheck(null);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setError(e.message || Object.values(e.fieldErrors)[0] || '');
    } finally {
      setBusy(null);
    }
  }

  const problems = (done ?? check)?.rows.filter((row) => !row.ok) ?? [];
  const doneMessage = (created: number, skipped: number) =>
    skipped
      ? created === 1
        ? t('members.import_done_skipped_one', { count: created, skipped })
        : t('members.import_done_skipped_other', { count: created, skipped })
      : created === 1
        ? t('members.import_done_one', { count: created })
        : t('members.import_done_other', { count: created });
  return (
    <Screen>
      <Card title={t('members.import_title')} subtitle={t('members.import_subtitle')} tone="accent">
        <Step number={1} text={t('members.import_step_1')} />
        <Step number={2} text={t('members.import_step_2')} />
        <Step number={3} text={t('members.import_step_3')} />
        <Text style={[styles.hint, { color: theme.textSecondary }]}>{t('members.import_hint')}</Text>
        <Button
          title={t('members.download_template')}
          icon="download"
          variant="secondary"
          onPress={() => Linking.openURL(MEMBER_IMPORT_TEMPLATE_URL)}
        />
      </Card>

      {error ? <ErrorBanner message={error} /> : null}

      <Button
        title={file ? t('members.choose_another_file') : t('members.choose_file')}
        icon="upload"
        variant={check?.ok ? 'secondary' : 'primary'}
        loading={busy === 'checking'}
        disabled={busy !== null}
        onPress={chooseFile}
      />

      {check ? (
        <Card title={file?.name ?? t('members.your_file')} subtitle={t('members.import_found', { count: check.total })}>
          <Summary ok={check.ok} problems={check.total - check.ok} />
          {check.ok > 0 ? (
            <Button
              title={
                check.ok === 1
                  ? t('members.import_button_one', { count: check.ok })
                  : t('members.import_button_other', { count: check.ok })
              }
              icon="check"
              loading={busy === 'importing'}
              disabled={busy !== null}
              onPress={importGoodRows}
            />
          ) : null}
          {problems.length ? (
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              {t('members.import_skip_note')}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {done ? (
        <Card title={t('members.import_finished')} tone="success">
          <Text style={[styles.doneText, { color: theme.text }]}>
            {doneMessage(done.created, problems.length)}
          </Text>
          <Button
            title={t('members.go_to_members')}
            icon="people"
            onPress={() => router.replace({ pathname: '/business/[id]/members', params: { id: account.id } })}
          />
        </Card>
      ) : null}

      {problems.length ? (
        <Card title={t('members.rows_with_problems')} subtitle={t('members.rows_match_file')}>
          {problems.slice(0, 100).map((row) => (
            <View key={row.row} style={styles.problem}>
              <Text style={[styles.problemTitle, { color: theme.text }]}>
                {t('members.row_number', { row: row.row })}
                {row.name ? ` · ${row.name}` : ''}
              </Text>
              {row.errors.map((message) => (
                <Text key={message} style={[styles.problemText, { color: theme.danger }]}>
                  {message}
                </Text>
              ))}
            </View>
          ))}
          {problems.length > 100 ? (
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              {t('members.and_more', { count: problems.length - 100 })}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

function Step({ number, text }: { number: number; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNumber, { backgroundColor: theme.primary }]}>
        <Text style={[styles.stepNumberText, { color: theme.onPrimary }]}>{number}</Text>
      </View>
      <Text style={[styles.stepText, { color: theme.text }]}>{text}</Text>
    </View>
  );
}

function Summary({ ok, problems }: { ok: number; problems: number }) {
  const theme = useTheme();
  const t = useT();
  return (
    <View style={styles.summary}>
      <View style={styles.summaryItem}>
        <Icon name="checkCircle" color={theme.success} size={20} />
        <Text style={[styles.summaryText, { color: theme.text }]}>{t('members.ready_to_import', { count: ok })}</Text>
      </View>
      {problems ? (
        <View style={styles.summaryItem}>
          <Icon name="warning" color={theme.danger} size={20} />
          <Text style={[styles.summaryText, { color: theme.text }]}>{t('members.with_problems', { count: problems })}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  summary: {
    gap: Spacing.two,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  summaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  doneText: {
    fontSize: 16,
    fontWeight: '600',
  },
  problem: {
    gap: 2,
    paddingVertical: Spacing.one,
  },
  problemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  problemText: {
    fontSize: 14,
    lineHeight: 19,
  },
});
