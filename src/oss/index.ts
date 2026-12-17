import { getWeaveFoxApiKey } from '../utils/env';

const FILES_URL = 'https://www.weavefox.cn/api/v1/cloud/oss/files';

export interface OssFile {
  id: string;
  path: string;
  url: string;
  size: number;
  mime: string | null;
  name: string | null;
  createdAt: string;
}

export interface OssFileList {
  files: OssFile[];
  total: number;
  limit: number;
  offset: number;
}

export class OssError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'OssError';
  }
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud function.
 *
 * @example
 * ```ts
 * import { createOss } from '@weavefox/weaver';
 * const { files } = await createOss().list();
 * ```
 */
export function createOss() {
  const key = getWeaveFoxApiKey();

  async function request(url: string | URL, init?: RequestInit): Promise<Response> {
    const response = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${key}` },
      redirect: 'error',
    });
    if (response.ok) return response;

    const payload: { error?: { message?: string; code?: string } } | null =
      await response.json().catch(() => null);
    throw new OssError(
      payload?.error?.message ?? `WeaveFox OSS request failed (HTTP ${response.status})`,
      response.status,
      payload?.error?.code,
    );
  }

  return {
    /**
     * Upload a File as-is, or supply a filename for a Blob.
     * @example
     * ```ts
     * const { url } = await oss.upload(file);
     * ```
     */
    async upload(file: Blob, filename?: string): Promise<OssFile> {
      const form = new FormData();
      if (filename === undefined) form.append('file', file);
      else form.append('file', file, filename);
      const response = await request(FILES_URL, { method: 'POST', body: form });
      return response.json();
    },

    /**
     * @example
     * ```ts
     * const { files } = await oss.list({ limit: 20 });
     * ```
     */
    async list({ limit, offset }: { limit?: number; offset?: number } = {}): Promise<OssFileList> {
      const url = new URL(FILES_URL);
      if (limit !== undefined) url.searchParams.set('limit', String(limit));
      if (offset !== undefined) url.searchParams.set('offset', String(offset));
      const response = await request(url);
      return response.json();
    },

    /**
     * @example
     * ```ts
     * await oss.remove(fileId);
     * ```
     */
    async remove(fileId: string): Promise<void> {
      if (!fileId || fileId === '.' || fileId === '..') throw new TypeError('Invalid OSS file ID');
      await request(`${FILES_URL}/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
    },
  };
}
