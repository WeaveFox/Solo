import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTracker } from '../../src';

describe('createTracker', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards the event and data to WFTK', () => {
    const tracker = createTracker();
    const trackMock = vi.fn();
    vi.stubGlobal('window', { WFTK: { track: trackMock } });
    const data = { label: 'header-signup' };

    tracker.track('signup_click', data);

    expect(trackMock).toHaveBeenCalledOnce();
    expect(trackMock).toHaveBeenCalledWith('signup_click', data);
  });

  it.each([undefined, {}, { WFTK: {} }])('does nothing without the injected tracker (%s)', (browser) => {
    vi.stubGlobal('window', browser);
    expect(() => createTracker().track('signup_click')).not.toThrow();
  });
});
