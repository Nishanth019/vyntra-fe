import { firstBill, initialStay, type StayValues } from '@/components/pg/stay-fields';
import { moneyInput } from '@/lib/format';

const base = {
  bed: null, rent: '5000', start_date: '2026-10-10', due_day: '', cycle: 1, prorate: true, deposit_amount: '',
  deposit_paid: '', paid_now: '', method: 'CASH', charges: [], paid_until: '',
} as unknown as StayValues;

afterEach(() => jest.useRealTimers());

test('"Paid in full" fills the amount without float noise', () => {
  expect(moneyInput(3703.6499999999996)).toBe('3703.65');
  expect(moneyInput(5000)).toBe('5000');
});

test('a rent of just "." shows no bill instead of ₹NaN', () => {
  expect(firstBill({ ...base, rent: '.' })).toBeNull();
  expect(firstBill({ ...base, rent: '0' })).not.toBeNull();
});

test('the joining date defaults to the Indian date, not the phone\'s', () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-07T20:00:00Z')); // 8 Dec 01:30 in India, 7 Dec in New York
  expect(initialStay(null, []).start_date).toBe('2026-12-08');
});
