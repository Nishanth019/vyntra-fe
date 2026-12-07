import { ApiError, type OwnerWhatsApp } from '@/lib/api';
import {
  NO_NUMBER_ERROR,
  PHONE_ERROR,
  buildUpdate,
  displayPhone,
  fieldPhone,
  phoneEdited,
  saveError,
  showCard,
  shownSwitches,
  statusMessage,
} from '@/lib/owner-whatsapp';

const base: OwnerWhatsApp = {
  available: true, can_edit: true, phone: '919876543210', morning: false, evening: false, status: 'OFF',
  confirmed_at: null, stopped_at: null,
};

test('card shows only when the server says WhatsApp is available', () => {
  expect(showCard(base)).toBe(true);
  expect(showCard({ ...base, available: false })).toBe(false);
  expect(showCard(null)).toBe(false); // older API: the call failed
});

test('saved number: 91 dropped in the field, spaced for reading', () => {
  expect(fieldPhone('919876543210')).toBe('9876543210');
  expect(fieldPhone(null)).toBe('');
  expect(displayPhone('919876543210')).toBe('+91 98765 43210');
});

test('status line for each state', () => {
  expect(statusMessage(base)).toBeNull();
  expect(statusMessage({ ...base, morning: true, status: 'WAITING' })?.text).toBe(
    'We sent a WhatsApp message to +91 98765 43210. Tap "Yes, it\'s me" in it to start.',
  );
  expect(statusMessage({ ...base, morning: true, status: 'ON' })).toEqual({ text: 'On.', tone: 'success' });
  expect(statusMessage({ ...base, morning: true, status: 'STOPPED' })?.text).toBe(
    'Stopped. Turn a switch on to start again.',
  );
});

test('after STOP the switches show off', () => {
  expect(shownSwitches({ ...base, morning: true, evening: true, status: 'STOPPED' })).toEqual({
    morning: false,
    evening: false,
  });
  expect(shownSwitches({ ...base, morning: true, status: 'ON' })).toEqual({ morning: true, evening: false });
});

test('+91, 0 and spaces typed are the same number, not an edit', () => {
  for (const typed of ['9876543210', '+91 98765 43210', '098765 43210', ' 91 9876543210 ', '98765-43210']) {
    expect(phoneEdited(base, typed)).toBe(false);
  }
  expect(phoneEdited(base, '9123456789')).toBe(true);
});

test('Save sends the new number as 10 digits, or says what is wrong', () => {
  expect(buildUpdate(base, '+91 91234 56789')).toEqual({ body: { phone: '9123456789' } });
  expect(buildUpdate(base, '9876543210')).toEqual({ body: null }); // nothing changed
  expect(buildUpdate(base, '12345')).toEqual({ error: PHONE_ERROR });
  expect(buildUpdate(base, '5123456789')).toEqual({ error: PHONE_ERROR }); // must start 6-9
  expect(buildUpdate(base, '')).toEqual({ error: NO_NUMBER_ERROR });
});

test('a switch sends both switches as shown, plus a newly typed number', () => {
  expect(buildUpdate(base, '9876543210', { key: 'morning', value: true })).toEqual({
    body: { morning: true, evening: false },
  });
  expect(buildUpdate(base, '91234 56789', { key: 'evening', value: true })).toEqual({
    body: { morning: false, evening: true, phone: '9123456789' },
  });
  // Turning on after STOP doesn't bring the other switch back.
  const stopped = { ...base, morning: true, evening: true, status: 'STOPPED' };
  expect(buildUpdate(stopped, '9876543210', { key: 'morning', value: true })).toEqual({
    body: { morning: true, evening: false },
  });
});

test('no phone on signup: turning on asks for the number first; turning off always works', () => {
  const noPhone = { ...base, phone: null };
  expect(buildUpdate(noPhone, '', { key: 'morning', value: true })).toEqual({ error: NO_NUMBER_ERROR });
  expect(buildUpdate(noPhone, '98765 43210', { key: 'morning', value: true })).toEqual({
    body: { morning: true, evening: false, phone: '9876543210' },
  });
  const on = { ...base, morning: true, status: 'ON' };
  expect(buildUpdate(on, '123', { key: 'morning', value: true })).toEqual({ error: PHONE_ERROR });
  expect(buildUpdate(on, '123', { key: 'morning', value: false })).toEqual({
    body: { morning: false, evening: false },
  });
});

test('API errors in plain words', () => {
  expect(saveError(new ApiError(400, '', { phone: 'Enter a 10-digit mobile number.' }))).toEqual({ field: PHONE_ERROR });
  expect(saveError(new ApiError(403, 'Only the business owner can change this.'))).toEqual({
    message: 'Only the owner can change this.',
  });
  expect(saveError(new ApiError(402, 'Your subscription has ended.')).message).toMatch(/Renew it from Subscription/);
  expect(saveError(new ApiError(0, "Can't reach the server. Check your internet connection and try again."))).toEqual({
    message: "Can't reach the server. Check your internet connection and try again.",
  });
  expect(saveError(new Error('boom'))).toEqual({ message: "Couldn't save. Please try again." });
});
