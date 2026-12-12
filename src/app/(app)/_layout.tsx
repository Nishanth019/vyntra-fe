import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { HeaderButton } from '@/components/ui/header-button';
import { useStackOptions } from '@/hooks/use-stack-options';
import { useT } from '@/lib/i18n';
import { usePushNotifications } from '@/lib/push';
import { useSession } from '@/lib/session';
import { SubscriptionProvider } from '@/lib/subscription';

/** Screens for a logged-in admin. The root layout only renders this group when there's a session. */
export default function AppLayout() {
  const stackOptions = useStackOptions();
  const t = useT();
  const { admin, signOut } = useSession();
  usePushNotifications(Boolean(admin));

  const logout = () => <HeaderButton icon="logout" label={t('nav.logout')} onPress={signOut} />;

  return (
    <SubscriptionProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={stackOptions}>
        <Stack.Screen name="index" options={{ title: 'Manaze', headerRight: logout }} />
        <Stack.Screen name="accounts/index" options={{ title: t('nav.your_organisations'), headerRight: logout }} />
        <Stack.Screen name="accounts/new" options={{ title: t('nav.add_organisation') }} />
        <Stack.Screen name="profile" options={{ title: t('nav.my_profile') }} />
        <Stack.Screen name="help" options={{ title: t('nav.help') }} />
        <Stack.Screen name="contact" options={{ title: t('nav.contact') }} />
        <Stack.Screen name="appearance" options={{ title: t('nav.theme') }} />
        <Stack.Screen name="app-language" options={{ title: t('language.screen_title') }} />
        <Stack.Screen name="subscription" options={{ title: t('nav.subscription') }} />
        {/* The business section has its own stack and header. */}
        <Stack.Screen name="business/[id]" options={{ headerShown: false }} />
      </Stack>
    </SubscriptionProvider>
  );
}
