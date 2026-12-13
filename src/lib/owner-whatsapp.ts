import { ApiError, type OwnerWhatsApp, type OwnerWhatsAppInput } from '@/lib/api';
import { t } from '@/lib/i18n';
import { isValidMobile, normalizeMobile } from '@/lib/mobile';

/** What the "Summary on WhatsApp" card shows and sends. No React here, so it can be unit tested. */

export type Switch = 'morning' | 'evening';

/** Errors for the number field are keys: show them with t(). */
export const NO_NUMBER_ERROR = 'notifications.wa_no_number_error';
export const PHONE_ERROR = 'notifications.wa_phone_error';

/** The card shows only when the server says WhatsApp is set up (older servers fail the call: no card). */
export function showCard(settings: OwnerWhatsApp | null) {
  return settings?.available === true;
}

/** "919876543210" → "9876543210" for the field; null → "". */
export function fieldPhone(phone: string | null) {
  if (!phone) return '';
  return phone.length === 12 && phone.startsWith('91') ? phone.slice(2) : phone;
}

/** "919876543210" → "+91 98765 43210". */
export function displayPhone(phone: string | null) {
  const digits = fieldPhone(phone);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/** After the owner replied STOP the switches show off, so turning one on starts it again. */
export function shownSwitches(settings: OwnerWhatsApp): Record<Switch, boolean> {
  if (settings.status === 'STOPPED') return { morning: false, evening: false };
  return { morning: settings.morning, evening: settings.evening };
}

/** The line under the switches; none while both are off. */
export function statusMessage(settings: OwnerWhatsApp): { text: string; tone: 'success' | 'warning' | 'muted' } | null {
  switch (settings.status) {
    case 'WAITING':
      return {
        text: t('notifications.wa_waiting', { phone: displayPhone(settings.phone) }),
        tone: 'warning',
      };
    case 'ON':
      return { text: t('notifications.wa_on'), tone: 'success' };
    case 'STOPPED':
      return { text: t('notifications.wa_stopped'), tone: 'muted' };
    default:
      return null;
  }
}

/** The typed number differs from the saved one (+91, 0 and spaces don't count as a change). */
export function phoneEdited(settings: OwnerWhatsApp, field: string) {
  return normalizeMobile(field.trim()) !== fieldPhone(settings.phone);
}

/**
 * What to send for Save (no `change`) or for flipping a switch. Both switches are always sent as shown,
 * so turning one on after a STOP doesn't quietly turn the other back on too.
 * Returns an error for the number field instead when it can't be sent.
 */
export function buildUpdate(
  settings: OwnerWhatsApp,
  field: string,
  change?: { key: Switch; value: boolean },
): { body: OwnerWhatsAppInput | null; error?: undefined } | { body?: undefined; error: string } {
  const typed = normalizeMobile(field.trim());
  const edited = phoneEdited(settings, field);
  const valid = isValidMobile(typed);
  const turningOn = change?.value === true;

  if (!change) {
    if (!edited) return { body: null };
    if (!valid) return { error: typed ? PHONE_ERROR : NO_NUMBER_ERROR };
    return { body: { phone: typed } };
  }

  const body: OwnerWhatsAppInput = { ...shownSwitches(settings), [change.key]: change.value };
  if (edited && valid) body.phone = typed;
  if (turningOn && edited && !valid) return { error: typed ? PHONE_ERROR : NO_NUMBER_ERROR };
  if (turningOn && !edited && !settings.phone) return { error: NO_NUMBER_ERROR };
  return { body };
}

/** A failed save in plain words: `field` (a key) goes under the number, `message` under the card. */
export function saveError(error: unknown): { field?: string; message?: string } {
  if (!(error instanceof ApiError)) return { message: t('notifications.wa_save_failed') };
  if (error.fieldErrors.phone) return { field: PHONE_ERROR };
  if (error.status === 403) return { message: t('notifications.wa_owner_only') };
  if (error.status === 402) {
    return { message: t('notifications.wa_subscription_ended') };
  }
  return { message: error.message || t('notifications.wa_save_failed') };
}
