import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudError, createOss } from '../../src';

const filesUrl = 'https://www.weavefox.cn/api/v1/cloud/oss/files';
const uploaded = {
  id: 'file-1', path: 'notes.txt', url: 'https://example.test/notes.txt',
  size: 5, mime: 'text/plain', name: 'notes.txt', createdAt: '2026-01-01T00:00:00Z', appPublicId: null,
};

function mockFetch(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('createOss', () => {
  beforeEach(() => vi.stubEnv('WEAVEFOX_API_KEY', 'test-key'));

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    [new File(['hello'], 'notes.txt'), undefined],
    [new Blob(['hello']), 'notes.txt'],
  ])('uploads a file as multipart form data', async (input, filename) => {
    const fetch = mockFetch(Response.json(uploaded));
    await expect(createOss().upload(input, filename)).resolves.toEqual(uploaded);

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(filesUrl);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer test-key');
    expect(headers.has('Content-Type')).toBe(false);
    const file = (init?.body as FormData).get('file') as File;
    expect(file.name).toBe('notes.txt');
    expect(await file.text()).toBe('hello');
  });

  it('passes pagination, including a zero offset, and returns the bare response', async () => {
    const page = { files: [uploaded], total: 1, limit: 10, offset: 0 };
    const fetch = mockFetch(Response.json(page));
    await expect(createOss().list({ limit: 10, offset: 0 })).resolves.toEqual(page);
    expect(String(fetch.mock.calls[0][0])).toBe(`${filesUrl}?limit=10&offset=0`);
  });

  it('uses the unmodified files URL when pagination is omitted', async () => {
    const fetch = mockFetch(Response.json({ files: [], total: 0, limit: 20, offset: 0 }));
    await createOss().list();
    expect(String(fetch.mock.calls[0][0])).toBe(filesUrl);
  });

  it('encodes the file ID and accepts an empty delete response', async () => {
    const fetch = mockFetch(new Response(null, { status: 204 }));
    const oss = createOss();
    await expect(oss.remove('..')).rejects.toThrow('Invalid OSS file ID');
    await expect(oss.remove('file/id?')).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`${filesUrl}/file%2Fid%3F`, expect.objectContaining({ method: 'DELETE' }));
  });

  it('reports the HTTP status and platform error code', async () => {
    mockFetch(Response.json({ error: { message: 'Quota exceeded', code: 'insufficient_quota' } }, { status: 429 }));
    const error = await createOss().list().catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ name: 'CloudError', status: 429, code: 'insufficient_quota', message: 'Quota exceeded' });
  });

  it('reports a plain HTTP error if the body is not JSON', async () => {
    mockFetch(new Response('<html></html>', { status: 502 }));
    await expect(createOss().list()).rejects.toMatchObject({
      status: 502, message: 'WeaveFox OSS request failed (HTTP 502)',
    });
  });

  it.each([undefined, ' '])('rejects a missing or blank service key (%s)', (key) => {
    vi.stubEnv('WEAVEFOX_API_KEY', key);
    expect(() => createOss()).toThrow('WEAVEFOX_API_KEY');
  });

  it('rejects browser use even with a service key', () => {
    vi.stubGlobal('window', {});
    expect(() => createOss()).toThrow('must be called from the server');
  });
});
