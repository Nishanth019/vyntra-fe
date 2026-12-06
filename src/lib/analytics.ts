/**
 * Conversion events for ads (Android app). Firebase Analytics sends them to Google Analytics, and Google Ads
 * imports `sign_up` and `purchase` as conversions so the app campaign can aim for sign-ups and paid plans,
 * not just installs. The web version, analytics.web.ts, does nothing. Tracking must never break the app.
 */
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

function track(name: string, params?: Record<string, string | number>) {
  try {
    void Promise.resolve(logEvent(getAnalytics(), name, params)).catch(() => {});
  } catch {
    // Firebase not available in this build: ignore.
  }
}

export function trackSignUp() {
  track('sign_up', { method: 'mobile' });
}

export function trackPurchase(plan: { code: string; price: string; currency: string }) {
  const value = Number(plan.price);
  track('purchase', {
    currency: plan.currency || 'INR',
    value: Number.isFinite(value) ? value : 0,
    plan: plan.code,
  });
}
