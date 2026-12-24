import { getWeaveFoxApiKey } from './env';

const CLOUD_URL = 'https://www.weavefox.cn/api/v1/cloud';

export class CloudError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'CloudError';
  }
}

/** Query parameters for GET requests; undefined and null entries are omitted. */
export type CloudQuery = Record<string, string | number | boolean | undefined | null>;

export function createCloudClient(service: string) {
  const key = getWeaveFoxApiKey();

  async function request(path: string, init?: RequestInit): Promise<Response> {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${key}`);
    const response = await fetch(`${CLOUD_URL}${path}`, { ...init, headers, redirect: 'error' });
    if (response.ok) return response;

    const payload: {
      error?: { message?: string; code?: string | number | null; type?: string };
    } | null = await response.json().catch(() => null);
    const rawCode = payload?.error?.code;
    const code = rawCode != null ? String(rawCode) : payload?.error?.type;
    throw new CloudError(
      payload?.error?.message ?? `WeaveFox ${service} request failed (HTTP ${response.status})`,
      response.status,
      code,
    );
  }

  async function get<T>(path: string, params: CloudQuery = {}, init?: RequestInit): Promise<T> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) query.set(key, String(value));
    }
    const search = query.toString();
    const response = await request(`${path}${search ? `?${search}` : ''}`, init);
    return response.json();
  }

  async function post<T>(path: string, input: object): Promise<T> {
    const response = await request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return response.json();
  }

  return { request, get, post };
}
