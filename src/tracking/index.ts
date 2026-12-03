/**
 * Send a custom tracking event via the built-in Web tracking SDK (`window.WFTK`).
 *
 * The SDK is injected by the WeaveFox hosting environment, no installation or
 * initialization is needed. `track` automatically includes timestamp, device
 * fingerprint, session, page URL, etc. You only need to pass **event name**
 * and **business data**.
 *
 * This function is a safe wrapper: it checks `window?.WFTK?.track` before
 * calling, so it never throws when the SDK is absent (e.g. local development).
 *
 * @example Track a signup button click
 * ```ts
 * import { track } from '@weavefox/weaver';
 *
 * document.getElementById('signup-btn').addEventListener('click', () => {
 *   track('signup_click', {
 *     label: 'header-signup',
 *     page: 'home',
 *   });
 * });
 * ```
 *
 * @example Track order submission result (non-interaction scenario)
 * ```ts
 * import { track } from '@weavefox/weaver';
 *
 * async function submitOrder() {
 *   const res = await fetch('/api/order', { method: 'POST' });
 *   if (res.ok) {
 *     track('order_submit_success', {
 *       orderId: res.orderId,
 *       amount: res.amount,
 *       currency: 'CNY',
 *     });
 *   } else {
 *     track('order_submit_fail', { reason: res.error });
 *   }
 * }
 * ```
 *
 * @remarks
 * - Event names MUST use `snake_case` with clear semantics, e.g. `button_click`,
 *   `order_submit_success`, `form_submit_error`.
 * - Put ONLY business fields in `data`. Common fields (URL, device, session,
 *   fingerprint, browser, etc.) are collected automatically by the SDK, do NOT
 *   pass them again.
 *
 * @param event The event name, in `snake_case`
 * @param data  The business data to be tracked
 */
export function track(event: string, data?: Record<string, any>): void {
  window?.WFTK?.track && window.WFTK.track(event, data);
}

declare global {
  interface Window {
    WFTK?: {
      track: (event: string, data?: Record<string, any>) => void;
    };
  }
}

export {};
