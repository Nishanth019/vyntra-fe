import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { api, ApiError, setAuthToken, setUnauthorizedHandler, type Admin, type AuthResponse } from '@/lib/api';
import { adoptAccountLanguage, getLanguage, loadLanguage, setLanguage, type Language } from '@/lib/i18n';
import { getRegisteredPushToken } from '@/lib/push';
import { storage } from '@/lib/storage';
import { loadThemePreference } from '@/lib/theme-preference';

const TOKEN_KEY = 'access_token';
const ADMIN_KEY = 'admin';

type SessionContextValue = {
  admin: Admin | null;
  isLoading: boolean;
  signIn: (response: AuthResponse) => Promise<void>;
  signOut: () => void;
  /** Saves an updated profile, e.g. after editing it. */
  updateAdmin: (admin: Admin) => void;
  /** Switches the app's language and, when logged in, saves it on the account. */
  chooseLanguage: (language: Language) => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  function signOut() {
    // Sent before the token is cleared, so this phone stops getting this admin's notifications.
    const pushToken = getRegisteredPushToken();
    if (pushToken) api.unregisterDevice(pushToken).catch(() => {});
    setAuthToken(null);
    setAdmin(null);
    storage.remove(TOKEN_KEY);
    storage.remove(ADMIN_KEY);
    api.logout().catch(() => {});
  }

  async function signIn({ admin, access_token }: AuthResponse) {
    await storage.set(TOKEN_KEY, access_token);
    await storage.set(ADMIN_KEY, JSON.stringify(admin));
    setAuthToken(access_token);
    setAdmin(admin);
    // This phone's choice wins over the account's; a failure is fine, the next login sends it again.
    saveLanguage(getLanguage());
  }

  function saveLanguage(language: Language) {
    api.setLanguage(language).catch(() => {});
  }

  function chooseLanguage(language: Language) {
    setLanguage(language);
    if (admin) saveLanguage(language);
  }

  function updateAdmin(updated: Admin) {
    setAdmin(updated);
    storage.set(ADMIN_KEY, JSON.stringify(updated));
  }

  useEffect(() => {
    setUnauthorizedHandler(signOut);

    // Restore the saved session (and theme and language, so the first screen renders in the right colors and words)
    // so the app opens straight in, then refresh the profile in the background.
    (async () => {
      const [token, savedAdmin] = await Promise.all([
        storage.get(TOKEN_KEY),
        storage.get(ADMIN_KEY),
        loadThemePreference(),
        loadLanguage(),
      ]);
      if (!token || !savedAdmin) {
        setIsLoading(false);
        return;
      }
      const restored: Admin = JSON.parse(savedAdmin);
      setAuthToken(token);
      setAdmin(restored);
      // Logged in before this phone chose a language (e.g. after the update): use the account's, if it has one.
      adoptAccountLanguage(restored.language);
      setIsLoading(false);

      try {
        const fresh = await api.me();
        updateAdmin(fresh);
        adoptAccountLanguage(fresh.language);
      } catch (error) {
        // A 401 already signed us out; offline keeps the saved profile.
        if (!(error instanceof ApiError)) throw error;
      }
    })();

    return () => setUnauthorizedHandler(null);
  }, []);

  return <SessionContext value={{ admin, isLoading, signIn, signOut, updateAdmin, chooseLanguage }}>{children}</SessionContext>;
}
