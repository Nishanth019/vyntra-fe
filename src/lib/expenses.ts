import type { IconName } from '@/components/ui/icon';
import type { ExpenseCategory } from '@/lib/api';

/** `label` is a key: show it with t(). */
export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string; icon: IconName }[] = [
  { value: 'RENT', label: 'expenses.category_rent', icon: 'store' },
  { value: 'ELECTRICITY', label: 'expenses.category_electricity', icon: 'sun' },
  { value: 'WATER', label: 'expenses.category_water', icon: 'globe' },
  { value: 'INTERNET', label: 'expenses.category_internet', icon: 'globe' },
  { value: 'SALARY', label: 'expenses.category_salary', icon: 'staff' },
  { value: 'MAINTENANCE', label: 'expenses.category_maintenance', icon: 'settings' },
  { value: 'REPAIRS', label: 'expenses.category_repairs', icon: 'edit' },
  { value: 'EQUIPMENT', label: 'expenses.category_equipment', icon: 'dumbbell' },
  { value: 'GROCERIES', label: 'expenses.category_groceries', icon: 'store' },
  { value: 'CLEANING', label: 'expenses.category_cleaning', icon: 'checkCircle' },
  { value: 'SUPPLIES', label: 'expenses.category_supplies', icon: 'document' },
  { value: 'MARKETING', label: 'expenses.category_marketing', icon: 'trendUp' },
  { value: 'TAXES', label: 'expenses.category_taxes', icon: 'bank' },
  { value: 'OTHER', label: 'expenses.category_other', icon: 'more' },
];

export function expenseCategory(value: ExpenseCategory) {
  return EXPENSE_CATEGORIES.find((category) => category.value === value) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

/** The first and last day of the month `offset` months from now, as YYYY-MM-DD, and its name. */
export function monthRange(offset: number) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return {
    from: iso(first),
    to: iso(last),
    month: iso(first).slice(0, 7),
    label: first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
  };
}
