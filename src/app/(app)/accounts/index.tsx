import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorBanner } from '@/components/ui/error-banner';
import { IconBadge } from '@/components/ui/icon-badge';
import { ListCard } from '@/components/ui/list-card';
import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/states';
import { Radius, Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useLanguage, useT } from '@/lib/i18n';

/** The admin's organisations of one business type, or a prompt to add the first one. */
export default function AccountsScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ typeId: string; typeName: string }>();
  const typeId = Number(params.typeId);
  const typeName = params.typeName ?? t('settings.business');
  const typeWord = useTypeWord(typeName);

  const fetchAccounts = useCallback(
    () =>
      api
        .businessAccounts()
        .then(({ results }) => results.filter((account) => account.business_type.id === typeId)),
    [typeId],
  );
  const { data: accounts, error, refreshing, refresh, retry } = useResource(fetchAccounts);

  function addOrganisation() {
    router.push({ pathname: '/accounts/new', params: { typeId: params.typeId, typeName } });
  }

  if (!accounts) return <LoadingState error={error} onRetry={retry} />;

  if (accounts.length === 0) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        {error ? <ErrorBanner message={error} /> : null}
        <GetStartedCard typeName={typeName} onAdd={addOrganisation} />
      </Screen>
    );
  }

  return (
    <Screen
      title={t('settings.choose_organisation')}
      subtitle={t('settings.pick_organisation', { type: typeWord })}
      onRefresh={refresh}
      refreshing={refreshing}>
      {error ? <ErrorBanner message={error} /> : null}
      <View style={styles.list}>
        {accounts.map((account) => (
          <ListCard
            key={account.id}
            title={account.name}
            subtitle={[account.city, account.state].filter(Boolean).join(', ') || account.contact_no}
            onPress={() => router.push({ pathname: '/business/[id]', params: { id: account.id } })}
          />
        ))}
      </View>
      <Button title={t('settings.add_organisation')} icon="add" variant="secondary" onPress={addOrganisation} />
    </Screen>
  );
}

/** The business type inside a sentence: lower case in English ("your gym"), as sent in the other languages. */
function useTypeWord(typeName: string) {
  return useLanguage().language === 'en' ? typeName.toLowerCase() : typeName;
}

function GetStartedCard({ typeName, onAdd }: { typeName: string; onAdd: () => void }) {
  const theme = useTheme();
  const t = useT();
  const typeWord = useTypeWord(typeName);

  return (
    <View style={[styles.hero, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={[styles.heroTop, { backgroundColor: theme.primary }]}>
        <View style={[styles.heroLogo, { backgroundColor: theme.onPrimary }]}>
          <BrandMark color={theme.primary} size={32} />
        </View>
        <View style={styles.heroText}>
          <Text style={[styles.heroTitle, { color: theme.onPrimary }]}>{t('settings.manage_your_type', { type: typeName })}</Text>
          <Text style={[styles.heroSubtitle, { color: theme.onPrimary }]}>
            {t('settings.add_to_start', { type: typeWord })}
          </Text>
        </View>
      </View>
      <View style={styles.heroBody}>
        <Card tone="primary">
          <View style={styles.featureRow}>
            <IconBadge name="store" />
            <View style={styles.heroText}>
              <Text style={[styles.featureTitle, { color: theme.text }]}>{t('settings.add_your_organisation')}</Text>
              <Text style={[styles.featureText, { color: theme.textSecondary }]}>
                {typeName.startsWith('PG')
                  ? t('settings.create_to_manage_pg', { type: typeWord })
                  : t('settings.create_to_manage_gym', { type: typeWord })}
              </Text>
            </View>
          </View>
        </Card>
        <Button title={t('settings.add_organisation')} icon="add" onPress={onAdd} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three,
  },
  hero: {
    borderWidth: 1,
    borderRadius: Radius.lg + 4,
    overflow: 'hidden',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  heroLogo: {
    width: 56,
    height: 56,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
    gap: Spacing.one,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    opacity: 0.9,
  },
  heroBody: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  featureRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  featureTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  featureText: {
    fontSize: 14,
    lineHeight: 21,
  },
});
