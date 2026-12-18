import { describe, expect, it, vi } from 'vitest';
import { CloudError } from '../../src';
import { createCloudClient } from '../../src/utils/cloud';
import { mockFetch, setupCloudMocks } from './cloud.mock';

describe('createCloudClient', () => {
  setupCloudMocks();

  it('reports the platform error message, HTTP status, and code', async () => {
    mockFetch(Response.json({ error: { message: 'Content blocked', code: 'content_filtered' } }, { status: 403 }));
    const error = await createCloudClient('Test').post('/test', {}).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ name: 'CloudError', message: 'Content blocked', status: 403, code: 'content_filtered' });
  });

  it('falls back to the error type when no code is present', async () => {
    mockFetch(Response.json({ error: { type: 'rate_limit_error', message: 'Too many requests' } }, { status: 429 }));
    const error = await createCloudClient('Test').post('/test', {}).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ name: 'CloudError', message: 'Too many requests', status: 429, code: 'rate_limit_error' });
  });

  it('reports the service and status for a non-JSON HTTP error', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }));
    await expect(createCloudClient('Test').post('/test', {})).rejects.toMatchObject({
      message: 'WeaveFox Test request failed (HTTP 502)', status: 502,
    });
  });

  it('rejects creation without the service key', () => {
    vi.stubEnv('WEAVEFOX_API_KEY', undefined);
    expect(() => createCloudClient('Test')).toThrow('WEAVEFOX_API_KEY');
  });

  it('sends query parameters, coercing values and omitting undefined and null entries', async () => {
    const result = { ok: true };
    const fetch = mockFetch(Response.json(result));
    const params = { text: 'a b', page: 2, flag: true, dropped: undefined, gone: null };
    await expect(createCloudClient('Test').get('/test', params)).resolves.toEqual(result);

    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://www.weavefox.cn/api/v1/cloud/test?text=a+b&page=2&flag=true');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('uses the bare path without a trailing question mark when no parameters are given', async () => {
    const fetch = mockFetch(Response.json({}));
    await createCloudClient('Test').get('/test');
    expect(String(fetch.mock.calls[0][0])).toBe('https://www.weavefox.cn/api/v1/cloud/test');
  });

  it('rejects browser use even with a service key', () => {
    vi.stubGlobal('window', {});
    expect(() => createCloudClient('Test')).toThrow('must be called from the server');
  });
});
