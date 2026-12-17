import { getWeaveFoxApiKey } from './env';

const CLOUD_URL = 'https://www.weavefox.cn/api/v1/cloud';

export class CloudError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'CloudError';
  }
}

export function createCloudClient(service: string) {
  const key = getWeaveFoxApiKey();

  async function request(path: string, init?: RequestInit): Promise<Response> {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${key}`);
    const response = await fetch(`${CLOUD_URL}${path}`, { ...init, headers, redirect: 'error' });
    if (response.ok) return response;

    const payload: { error?: { message?: string; code?: string } } | null =
      await response.json().catch(() => null);
    throw new CloudError(
      payload?.error?.message ?? `WeaveFox ${service} request failed (HTTP ${response.status})`,
      response.status,
      payload?.error?.code,
    );
  }

  async function post<T>(path: string, input: object): Promise<T> {
    const response = await request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return response.json();
  }

  return { request, post };
}
