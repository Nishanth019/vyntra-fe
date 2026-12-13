import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/lib/i18n';

/** Questions and answers as keys for t(). */
const FAQS = [
  { question: 'account.faq_add_member_q', answer: 'account.faq_add_member_a' },
  { question: 'account.faq_plan_first_q', answer: 'account.faq_plan_first_a' },
  { question: 'account.faq_renew_q', answer: 'account.faq_renew_a' },
  { question: 'account.faq_payment_later_q', answer: 'account.faq_payment_later_a' },
  { question: 'account.faq_statuses_q', answer: 'account.faq_statuses_a' },
  { question: 'account.faq_attendance_q', answer: 'account.faq_attendance_a' },
  { question: 'account.faq_admins_q', answer: 'account.faq_admins_a' },
  { question: 'account.faq_deactivate_q', answer: 'account.faq_deactivate_a' },
];

export default function HelpScreen() {
  const t = useT();
  return (
    <Screen title={t('account.help_title')} subtitle={t('account.help_subtitle')}>
      <View style={styles.list}>
        {FAQS.map((faq) => (
          <FaqItem key={faq.question} {...faq} />
        ))}
      </View>
      <Button title={t('account.help_contact')} icon="support" variant="secondary" onPress={() => router.push('/contact')} />
    </Screen>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const theme = useTheme();
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <View style={[styles.item, { backgroundColor: theme.surface, borderColor: open ? theme.primary : theme.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.question}>
        <Text style={[styles.questionText, { color: theme.text }]}>{t(question)}</Text>
        <View style={open && styles.rotated}>
          <Icon name="chevronDown" color={open ? theme.primary : theme.textSecondary} size={20} />
        </View>
      </Pressable>
      {open ? <Text style={[styles.answer, { color: theme.textSecondary }]}>{t(answer)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two + 2,
  },
  item: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.three,
  },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  questionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  rotated: {
    transform: [{ rotate: '180deg' }],
  },
  answer: {
    fontSize: 15,
    lineHeight: 22,
    paddingBottom: Spacing.three,
  },
});
