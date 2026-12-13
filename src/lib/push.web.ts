// Push notifications are phone-only; on web these do nothing (notifications still show in the app).
import { t } from '@/lib/i18n';

export function getRegisteredPushToken(): string | null {
  return null;
}

export function usePushNotifications(_loggedIn: boolean) {}

export async function registerForPush(): Promise<{ token?: string; problem?: string }> {
  return { problem: t('notifications.push_real_phone') };
}
