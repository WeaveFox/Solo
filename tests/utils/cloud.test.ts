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

  it('rejects browser use even with a service key', () => {
    vi.stubGlobal('window', {});
    expect(() => createCloudClient('Test')).toThrow('must be called from the server');
  });
});
