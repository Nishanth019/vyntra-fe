import type { PgDashboard, PgTenantQuery } from '@/lib/api';

export type TenantFilterKey = 'living' | 'dues' | 'notice' | 'past';

/** The chips above a PG's tenant list; `label` is a key, shown with t(). */
export const TENANT_FILTERS: {
  key: TenantFilterKey;
  label: string;
  query: Omit<PgTenantQuery, 'business_account_id'>;
  count?: (stats: PgDashboard) => number;
}[] = [
  { key: 'living', label: 'pg.filter_living', query: { status: 'living' }, count: (s) => s.tenants.living },
  { key: 'dues', label: 'pg.filter_dues', query: { has_dues: true }, count: (s) => s.dues.tenants },
  { key: 'notice', label: 'pg.filter_notice', query: { status: 'notice' }, count: (s) => s.tenants.notice },
  { key: 'past', label: 'pg.filter_past', query: { status: 'past' } },
];

export function isTenantFilterKey(value: unknown): value is TenantFilterKey {
  return TENANT_FILTERS.some((filter) => filter.key === value);
}
