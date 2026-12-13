/**
 * Buying a Manaze plan in the app, on Razorpay's hosted payment page (UPI AutoPay, cards, net banking).
 * The page opens in an in-app browser; when the buyer comes back, the backend reads the subscription from Razorpay
 * (the webhook confirms it again). The website version, billing.web.ts, uses Razorpay Checkout instead.
 */
import * as WebBrowser from 'expo-web-browser';

import { trackPurchase } from '@/lib/analytics';
import { api, type SubscriptionInfo, type SubscriptionPlan } from '@/lib/api';
import { useT } from '@/lib/i18n';

import type { Checkout } from './billing-types';

export type { Checkout } from './billing-types';

// The webhook usually lands within a few seconds of paying; keep checking for a little while after that.
const CONFIRM_ATTEMPTS = 8;
const CONFIRM_DELAY_MS = 2500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits for Razorpay to report the new plan as paid (or scheduled), or gives up (the buyer probably closed the page). */
async function waitForActivation(subscriptionId: string) {
  for (let attempt = 0; attempt < CONFIRM_ATTEMPTS; attempt++) {
    const info = await api.syncRazorpay(subscriptionId);
    if (info.state === 'ACTIVE') return info;
    await wait(CONFIRM_DELAY_MS);
  }
  return null;
}

// The second argument (login id) is only needed by store billing; Razorpay gets it from the backend.
export function useCheckout(info: SubscriptionInfo | null, _adminId?: number): Checkout {
  const enabled = Boolean(info?.payment_options.razorpay);
  const t = useT();

  async function buy(plan: SubscriptionPlan) {
    const checkout = await api.startRazorpayCheckout(plan.code);
    if (!checkout.payment_url) throw new Error(t('account.payment_page_error'));
    await WebBrowser.openBrowserAsync(checkout.payment_url);
    const activated = await waitForActivation(checkout.subscription_id);
    if (activated) trackPurchase(plan);
    return activated;
  }

  return {
    store: enabled ? 'razorpay' : null,
    ready: true,
    prices: {},
    buy,
    manage: null,
    unavailableReason: t('account.payment_unavailable'),
  };
}
