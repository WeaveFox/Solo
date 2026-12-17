import { afterEach, beforeEach, expect, vi } from 'vitest';

export function setupCloudMocks() {
  beforeEach(() => vi.stubEnv('WEAVEFOX_API_KEY', 'test-key'));

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
}

export function mockFetch(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export async function expectPost<Input, Result>(
  path: string, call: (input: Input) => Promise<Result>, input: Input, result: Result,
) {
  const fetch = mockFetch(Response.json(result));
  await expect(call(input)).resolves.toEqual(result);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    `https://www.weavefox.cn/api/v1/cloud${path}`,
    expect.objectContaining({ method: 'POST', redirect: 'error' }),
  );
  const init = fetch.mock.calls[0][1];
  const headers = new Headers(init?.headers);
  expect(headers.get('Authorization')).toBe('Bearer test-key');
  expect(headers.get('Content-Type')).toBe('application/json');
  expect(JSON.parse(init?.body as string)).toEqual(input);
}
