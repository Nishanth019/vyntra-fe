import { ApiError, type OwnerWhatsApp, type OwnerWhatsAppInput } from '@/lib/api';
import { isValidMobile, normalizeMobile } from '@/lib/mobile';

/** What the "Summary on WhatsApp" card shows and sends. No React here, so it can be unit tested. */

export type Switch = 'morning' | 'evening';

export const NO_NUMBER_ERROR = 'Enter your WhatsApp number first.';
export const PHONE_ERROR = 'Enter a 10-digit mobile number, like 98765 43210.';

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
        text: `We sent a WhatsApp message to ${displayPhone(settings.phone)}. Tap "Yes, it's me" in it to start.`,
        tone: 'warning',
      };
    case 'ON':
      return { text: 'On.', tone: 'success' };
    case 'STOPPED':
      return { text: 'Stopped. Turn a switch on to start again.', tone: 'muted' };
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

/** A failed save in plain words: `field` goes under the number, `message` under the card. */
export function saveError(error: unknown): { field?: string; message?: string } {
  if (!(error instanceof ApiError)) return { message: "Couldn't save. Please try again." };
  if (error.fieldErrors.phone) return { field: PHONE_ERROR };
  if (error.status === 403) return { message: 'Only the owner can change this.' };
  if (error.status === 402) {
    return { message: 'Your subscription has ended. Renew it from Subscription in the menu to turn this on.' };
  }
  return { message: error.message || "Couldn't save. Please try again." };
}
