import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWeaveFoxApiKey } from '../../src/utils/env';

describe('getWeaveFoxApiKey', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('reads the service key at call time and trims whitespace', () => {
    vi.stubEnv('WEAVEFOX_API_KEY', '  first-key\n');
    expect(getWeaveFoxApiKey()).toBe('first-key');

    vi.stubEnv('WEAVEFOX_API_KEY', 'second-key');
    expect(getWeaveFoxApiKey()).toBe('second-key');
  });

  it.each([undefined, '', '  '])('rejects a missing or blank key (%s)', (key) => {
    vi.stubEnv('WEAVEFOX_API_KEY', key);
    expect(() => getWeaveFoxApiKey()).toThrow('WEAVEFOX_API_KEY');
  });

  it('rejects browser calls even when a key is set', () => {
    vi.stubEnv('WEAVEFOX_API_KEY', 'test-key');
    vi.stubGlobal('window', {});
    expect(() => getWeaveFoxApiKey()).toThrow('must be called from the server');
  });
});
