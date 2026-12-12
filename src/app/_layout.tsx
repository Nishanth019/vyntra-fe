import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useLanguage } from '@/lib/i18n';
import { SessionProvider, useSession } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // Lets every form scroll the field being typed into above the keyboard.
    <KeyboardProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </KeyboardProvider>
  );
}

function RootNavigator() {
  const { admin, isLoading } = useSession();
  const { chosen } = useLanguage();
  const scheme = useColorScheme();
  const theme = useTheme();

  // Keep the splash screen up until the saved session, language and words have been read.
  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }}>
        {/* Until this phone has chosen a language, only the language screen shows. */}
        <Stack.Protected guard={!chosen}>
          <Stack.Screen name="language" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={chosen && !!admin}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={chosen && !admin}>
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="signup" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
