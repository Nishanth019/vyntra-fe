import type { IconName } from '@/components/ui/icon';
import { formatMoney } from '@/lib/format';
import { t } from '@/lib/i18n';

/** `label` is a word key: show it with t(). */
export const PAYMENT_METHODS: { value: string; label: string; icon: IconName }[] = [
  { value: 'CASH', label: 'payments.method_cash', icon: 'money' },
  { value: 'UPI', label: 'payments.method_upi', icon: 'qr' },
  { value: 'CARD', label: 'payments.method_card', icon: 'card' },
  { value: 'BANK_TRANSFER', label: 'payments.method_bank', icon: 'bank' },
];

export function paymentMethodLabel(value: string) {
  const label = PAYMENT_METHODS.find((method) => method.value === value)?.label;
  return label ? t(label) : value;
}

/** Why a typed payment amount can't be saved, or '' when it's fine. `due` is what's left to pay. */
export function paymentAmountError(text: string, due: number) {
  const amount = Number(text);
  if (!text.trim() || !(amount > 0)) return t('payments.amount_required');
  if (due <= 0) return t('payments.nothing_due');
  if (amount > due) return t('payments.more_than_due', { amount: formatMoney(due) });
  return '';
}
