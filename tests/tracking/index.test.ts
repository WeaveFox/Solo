import { afterEach, describe, expect, it, vi } from 'vitest';
import { track } from '../../src';

describe('track', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards the event and data to WFTK', () => {
    const trackMock = vi.fn();
    vi.stubGlobal('window', { WFTK: { track: trackMock } });
    const data = { label: 'header-signup' };

    track('signup_click', data);

    expect(trackMock).toHaveBeenCalledOnce();
    expect(trackMock).toHaveBeenCalledWith('signup_click', data);
  });

  it('does nothing when WFTK is unavailable', () => {
    vi.stubGlobal('window', {});

    expect(() => track('signup_click')).not.toThrow();
  });
});
