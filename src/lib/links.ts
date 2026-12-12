const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.manaze.online/api/v1';
// Public pages live on the main domain (api.manaze.online → manaze.online); other hosts are used as they are.
const SITE_URL = API_URL.replace(/\/api\/v1\/?$/, '').replace('://api.manaze.online', '://manaze.online');

/** Public pages served by the backend (needed for the Play Store listing too). */
export const PRIVACY_POLICY_URL = `${SITE_URL}/privacy/`;
export const ACCOUNT_DELETION_URL = `${SITE_URL}/account-deletion/`;

/** Excel/CSV template for importing members (headings plus one example row). */
export const MEMBER_IMPORT_TEMPLATE_URL = `${API_URL}/members/import/template/`;

/** A payment's printable receipt (the token in the link stands in for the login). */
export const receiptUrl = (token: string) => `${SITE_URL}/receipts/${token}/`;

/** Policy pages Razorpay requires to be linked from the website (`label` is a key for t()). */
export const POLICY_LINKS = [
  { label: 'auth.policy_terms', url: `${SITE_URL}/terms/` },
  { label: 'auth.policy_privacy', url: PRIVACY_POLICY_URL },
  { label: 'auth.policy_refunds', url: `${SITE_URL}/refunds/` },
  { label: 'auth.policy_shipping', url: `${SITE_URL}/shipping/` },
  { label: 'auth.policy_contact', url: `${SITE_URL}/contact/` },
];
