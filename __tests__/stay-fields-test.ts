import { billCycles, firstBill, paidUntilChoice, stayInput, validateStay, type StayValues } from '@/components/pg/stay-fields';
import type { BedChoice } from '@/components/pg/bed-picker';

// Expected bills come from the server's own rules (vyntra/pg.py first_period, first_bill, ensure_bills) and the
// same dates as its tests (vyntra/tests/test_pg.py, test_qa_pg_rent.py). Rent ₹5,000 unless said otherwise.

const BED = { bed: { id: 7 }, room: { rent_per_bed: '5000.00' } } as unknown as BedChoice;

function stay(patch: Partial<StayValues> = {}): StayValues {
  return {
    bed: BED, rent: '5000', start_date: '2026-10-10', due_day: '', cycle: 1, prorate: true,
    deposit_amount: '', deposit_paid: '', paid_now: '', method: 'CASH', charges: [], paid_until: '',
    ...patch,
  };
}

/** Noon on a day, phone time (New York in these tests). */
const on = (iso: string) => new Date(`${iso}T12:00:00`);
const periods = (values: StayValues, today: string) => billCycles(values, on(today)).map((c) => [c.start, c.end]);

afterEach(() => jest.useRealTimers());

describe('firstBill', () => {
  test('prorated to the next due day (server: 5,000 × 22 / 31 = 3,548)', () => {
    const bill = firstBill(stay({ start_date: '2026-10-10', due_day: '1' }))!;
    expect(bill).toMatchObject({ end: '2026-10-31', days: 22, partial: true, rent: 3548, total: 3548, dueDay: 1 });
  });

  test('full rent when not prorated', () => {
    expect(firstBill(stay({ start_date: '2026-10-10', due_day: '1', prorate: false }))!.rent).toBe(5000);
  });

  test('joining on the due day is a whole month', () => {
    expect(firstBill(stay({ start_date: '2026-10-10' }))).toMatchObject({ end: '2026-11-09', partial: false, rent: 5000, dueDay: 10 });
  });

  test('due day 20, joined on the 5th: 15 of 31 days', () => {
    expect(firstBill(stay({ start_date: '2026-09-05', due_day: '20' }))).toMatchObject({ end: '2026-09-19', days: 15, rent: 2419 });
  });

  test('joined on the 31st across the year end: due day 28, 28/31 of the rent', () => {
    expect(firstBill(stay({ start_date: '2025-12-31' }))).toMatchObject({ end: '2026-01-27', days: 28, rent: 4516, dueDay: 28 });
  });

  test('joined on the 30th of January: due day 28', () => {
    expect(firstBill(stay({ start_date: '2026-01-30' }))).toMatchObject({ end: '2026-02-27', days: 29, dueDay: 28 });
  });

  test('joined on 29 Feb 2024: due day 28, 28/29 of the rent', () => {
    expect(firstBill(stay({ start_date: '2024-02-29' }))).toMatchObject({ end: '2024-03-27', days: 28, rent: 4828, dueDay: 28 });
  });

  test('quarterly from the 1st is three whole months', () => {
    expect(firstBill(stay({ start_date: '2026-08-01', cycle: 3 }))).toMatchObject({ end: '2026-10-31', partial: false, rent: 15000 });
  });

  test('quarterly with a later due day prorates over the whole quarter', () => {
    // 10 Jan – 19 Jan, out of a quarter 20 Oct – 19 Jan (92 days): 15,000 × 10 / 92.
    expect(firstBill(stay({ start_date: '2026-01-10', due_day: '20', cycle: 3 }))).toMatchObject({
      end: '2026-01-19', days: 10, rent: 1630,
    });
  });

  test('one-time charges are added to the total', () => {
    const bill = firstBill(stay({ due_day: '1', charges: [{ description: 'Key', amount: '300' }] }))!;
    expect([bill.rent, bill.total]).toEqual([3548, 3848]);
  });

  test('no bill without a valid date or rent', () => {
    expect(firstBill(stay({ start_date: '2026-02-30' }))).toBeNull();
    expect(firstBill(stay({ rent: '' }))).toBeNull();
  });
});

describe('billCycles', () => {
  test('just the first bill when it covers today', () => {
    expect(periods(stay({ start_date: '2026-12-01' }), '2026-12-07')).toEqual([['2026-12-01', '2026-12-31']]);
  });

  test('every bill up to today, then full rent', () => {
    const cycles = billCycles(stay({ start_date: '2026-09-15', due_day: '1' }), on('2026-12-07'));
    expect(cycles.map((c) => c.start)).toEqual(['2026-09-15', '2026-10-01', '2026-11-01', '2026-12-01']);
    expect(cycles.map((c) => c.rent)).toEqual([2667, 5000, 5000, 5000]);
  });

  test('a bill starting today is included', () => {
    expect(periods(stay({ start_date: '2026-11-07' }), '2026-12-07')).toEqual([
      ['2026-11-07', '2026-12-06'],
      ['2026-12-07', '2027-01-06'],
    ]);
  });

  test('joined on the 31st: bills run 28th to 27th across the year end', () => {
    expect(periods(stay({ start_date: '2025-12-31' }), '2026-03-01')).toEqual([
      ['2025-12-31', '2026-01-27'],
      ['2026-01-28', '2026-02-27'],
      ['2026-02-28', '2026-03-27'],
    ]);
  });

  test('joined on the 30th: bills start 30 Jan, 28 Feb, 28 Mar', () => {
    expect(periods(stay({ start_date: '2026-01-30' }), '2026-03-28').map(([start]) => start)).toEqual([
      '2026-01-30', '2026-02-28', '2026-03-28',
    ]);
  });

  test('leap year: joined 30 Jan 2024', () => {
    expect(periods(stay({ start_date: '2024-01-30' }), '2024-02-29')).toEqual([
      ['2024-01-30', '2024-02-27'],
      ['2024-02-28', '2024-03-27'],
    ]);
  });

  test('uses the Indian date, like the server, on a phone in another time zone', () => {
    // 00:15 on 7 Dec in India is still 6 Dec in New York: the server has already made the 7 Dec bill.
    const justAfterMidnightInIndia = new Date('2026-12-07T00:15:00+05:30');
    const values = stay({ start_date: '2026-11-07' });
    expect(billCycles(values, justAfterMidnightInIndia).map((c) => c.start)).toEqual(['2026-11-07', '2026-12-07']);
    // 23:45 on 6 Dec in India is already 7 Dec in Auckland, but the 7 Dec bill doesn't exist yet.
    expect(billCycles(values, new Date('2026-12-06T23:45:00+05:30')).map((c) => c.start)).toEqual(['2026-11-07']);
  });

  test('quarterly', () => {
    const cycles = billCycles(stay({ start_date: '2026-08-01', cycle: 3 }), on('2026-12-07'));
    expect(cycles).toEqual([
      { start: '2026-08-01', end: '2026-10-31', rent: 15000 },
      { start: '2026-11-01', end: '2027-01-31', rent: 15000 },
    ]);
  });
});

describe('paidUntilChoice', () => {
  beforeEach(() => jest.useFakeTimers({ now: on('2026-12-07') }));
  const existing = (paid_until: string) => stay({ start_date: '2026-09-15', due_day: '1', paid_until });

  test('the chosen bill', () => {
    expect(paidUntilChoice(existing('2026-10-01'))).toEqual({ start: '2026-10-01', end: '2026-10-31', rent: 5000 });
  });

  test('"Nothing paid", or a date that is not a bill start, is no choice', () => {
    expect(paidUntilChoice(existing('none'))).toBeNull();
    expect(paidUntilChoice(existing('2026-10-02'))).toBeNull();
  });

  test('not asked when there is only one bill', () => {
    expect(paidUntilChoice(stay({ start_date: '2026-12-01', paid_until: '2026-12-01' }))).toBeNull();
  });
});

describe('stayInput', () => {
  beforeEach(() => jest.useFakeTimers({ now: on('2026-12-07') }));

  test('a new tenant: only what was filled in, money with 2 decimals', () => {
    expect(stayInput(stay({ start_date: '2026-12-07' }))).toEqual({
      bed_id: 7, rent: '5000.00', start_date: '2026-12-07', billing_cycle_months: 1, prorate_first_bill: true,
    });
  });

  test('everything filled in', () => {
    const input = stayInput(stay({
      start_date: '2026-09-15', due_day: '1', cycle: 3, prorate: false, rent: '4999.5',
      deposit_amount: '10000', deposit_paid: '5000', paid_now: '5300', method: 'UPI',
      charges: [{ description: ' Key ', amount: '300' }], paid_until: '2026-10-01',
    }));
    expect(input).toEqual({
      bed_id: 7, rent: '4999.50', start_date: '2026-09-15', billing_cycle_months: 3, prorate_first_bill: false,
      due_day: 1, deposit_amount: '10000.00', deposit_paid: '5000.00',
      charges: [{ description: 'Key', amount: '300.00' }],
      payment: { amount: '5300.00', payment_method: 'UPI' },
      rent_paid_until: '2026-10-01',
    });
  });

  test('"Nothing paid" sends no rent_paid_until', () => {
    expect(stayInput(stay({ start_date: '2026-09-15', due_day: '1', paid_until: 'none' }))).not.toHaveProperty('rent_paid_until');
  });
});

describe('validateStay', () => {
  beforeEach(() => jest.useFakeTimers({ now: on('2026-12-07') }));

  test('a complete stay has no errors', () => {
    expect(validateStay(stay({ start_date: '2026-12-07' }))).toEqual({});
  });

  test('each missing or wrong field says what to fix', () => {
    const errors = validateStay(stay({
      bed: null, rent: '', start_date: '2026-02-30', due_day: '29', deposit_amount: '1000', deposit_paid: '2000',
      charges: [{ description: '', amount: '100' }],
    }));
    expect(Object.keys(errors).sort()).toEqual(['bed', 'charges', 'deposit_paid', 'due_day', 'rent', 'start_date']);
  });

  test('due day must be 1 to 28, like the server', () => {
    expect(validateStay(stay({ due_day: '0' })).due_day).toBeDefined();
    expect(validateStay(stay({ due_day: '28' })).due_day).toBeUndefined();
    expect(validateStay(stay({ due_day: '1' })).due_day).toBeUndefined();
  });

  test('a tenant who joined before this bill must say what was paid already', () => {
    expect(validateStay(stay({ start_date: '2026-09-15', due_day: '1' })).paid_until).toBeDefined();
    expect(validateStay(stay({ start_date: '2026-09-15', due_day: '1', paid_until: 'none' })).paid_until).toBeUndefined();
  });
});
