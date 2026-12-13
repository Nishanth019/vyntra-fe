import type { IconName } from '@/components/ui/icon';
import type { Tone } from '@/components/ui/icon-badge';
import type { BusinessAccount, PgBill, PgTenancy, PgTenant } from '@/lib/api';
import { daysUntil, formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';

/** Whether the open business is a PG / hostel (its screens replace the gym ones). */
export function isPg(account: Pick<BusinessAccount, 'business_type'>) {
  return account.business_type.code === 'PG';
}

/** e.g. "Room 101 · Bed 2". */
export function bedLabel(tenancy: Pick<PgTenancy, 'bed'>) {
  return t('pg.bed_label', { room: tenancy.bed.room.room_number, bed: tenancy.bed.label });
}

/** `label` is a key: show it with t(). */
export const BILLING_CYCLES = [
  { months: 1, label: 'pg.cycle_monthly' },
  { months: 3, label: 'pg.cycle_quarterly' },
  { months: 6, label: 'pg.cycle_half_yearly' },
  { months: 12, label: 'pg.cycle_yearly' },
];

/** Where a tenant stands: living here, leaving soon, or moved out. */
export function tenantStatus(tenant: Pick<PgTenant, 'tenancy'>): { label: string; tone: Tone } {
  const tenancy = tenant.tenancy;
  if (!tenancy || tenancy.status === 'ENDED') {
    return {
      label: tenancy?.end_date ? t('pg.status_left', { date: formatDate(tenancy.end_date) }) : t('pg.status_moved_out'),
      tone: 'neutral',
    };
  }
  if (tenancy.status === 'NOTICE' && tenancy.expected_end_date) {
    const days = daysUntil(tenancy.expected_end_date);
    return {
      label: days < 0 ? t('pg.status_leaving_passed') : t('pg.status_leaving', { date: formatDate(tenancy.expected_end_date) }),
      tone: 'warning',
    };
  }
  return { label: t('pg.status_living'), tone: 'success' };
}

/** e.g. "Rent 1 Nov – 30 Nov" for a bill. */
export function billTitle(bill: Pick<PgBill, 'period_start' | 'period_end'>) {
  return `${formatDate(bill.period_start)} – ${formatDate(bill.period_end)}`;
}

export function billStatus(bill: Pick<PgBill, 'status' | 'is_overdue'>): { label: string; tone: Tone } {
  if (bill.status === 'PAID') return { label: t('pg.bill_paid'), tone: 'success' };
  if (bill.is_overdue) {
    return { label: bill.status === 'PARTIAL' ? t('pg.bill_part_paid_overdue') : t('pg.bill_overdue'), tone: 'danger' };
  }
  return { label: bill.status === 'PARTIAL' ? t('pg.bill_part_paid') : t('pg.bill_due'), tone: 'warning' };
}

/** `label` is a key: show it with t(). */
export const ID_TYPES = [
  { value: 'AADHAAR', label: 'pg.id_aadhaar' },
  { value: 'PAN', label: 'pg.id_pan' },
  { value: 'DL', label: 'pg.id_licence' },  // "Driving licence" didn't fit a third of a phone row
  { value: 'PASSPORT', label: 'pg.id_passport' },
  { value: 'VOTER', label: 'pg.id_voter' },
];

/** `label` is already in the chosen language (the room form shows it as it is). */
export const AMENITIES: { value: string; label: string }[] = [
  { value: 'ATTACHED_BATH', key: 'pg.amenity_attached_bath' },
  { value: 'BALCONY', key: 'pg.amenity_balcony' },
  { value: 'CUPBOARD', key: 'pg.amenity_cupboard' },
  { value: 'GEYSER', key: 'pg.amenity_geyser' },
  { value: 'TABLE', key: 'pg.amenity_table' },
  { value: 'TV', key: 'pg.amenity_tv' },
].map(({ value, key }) => ({
  value,
  get label() {
    return t(key);
  },
}));

/** `label` is a key: show it with t(). */
export const DEPOSIT_ENTRY: Record<string, { label: string; icon: IconName; tone: Tone }> = {
  COLLECT: { label: 'pg.deposit_collected', icon: 'savings', tone: 'success' },
  REFUND: { label: 'pg.deposit_refunded', icon: 'renew', tone: 'primary' },
  DEDUCT: { label: 'pg.deposit_kept', icon: 'wallet', tone: 'warning' },
};

/** A ready-to-send rent reminder (or a plain hello when nothing is due). Stays English: tenants may not read the owner's language. */
export function rentMessage(tenant: Pick<PgTenant, 'first_name' | 'total_due'>, pgName: string, upiId?: string | null) {
  const name = tenant.first_name.trim().split(' ')[0];
  if (Number(tenant.total_due) <= 0) return `Hi ${name}, `;
  const pay = upiId ? ` You can pay by UPI to ${upiId}.` : '';
  return `Hi ${name}, your rent of ${formatMoney(tenant.total_due)} at ${pgName} is pending.${pay} Thank you!`;
}
