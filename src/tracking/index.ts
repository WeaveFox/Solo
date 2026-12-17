type TrackingData = Record<string, unknown>;
type TrackingWindow = Window & {
  WFTK?: { track?: (event: string, data?: TrackingData) => void };
};

/**
 * Create a browser tracker using the SDK injected by WeaveFox hosting.
 * Calls do nothing when the injected tracker is absent.
 * @example
 * ```ts
 * import { createTracker } from '@weavefox/weaver';
 * createTracker().track('signup_click', { source: 'header' });
 * ```
 */
export function createTracker() {
  return {
    /** Send a snake_case event with business fields. Page and session context is added automatically. */
    track(event: string, data?: TrackingData): void {
      if (typeof window === 'undefined') return;
      (window as TrackingWindow).WFTK?.track?.(event, data);
    },
  };
}
