import { createCloudClient } from '../utils/cloud';

const FILES_PATH = '/oss/files';

export interface OssFile {
  id: string;
  path: string;
  url: string;
  size: number;
  mime: string | null;
  name: string | null;
  createdAt: string;
  appPublicId: string | null;
}

export interface OssListInput {
  limit?: number;
  offset?: number;
}

export interface OssListResult {
  files: OssFile[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createOss } from '@weavefox/weaver';
 * const { files } = await createOss().list();
 * ```
 */
export function createOss() {
  const { request } = createCloudClient('OSS');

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
      const response = await request(FILES_PATH, { method: 'POST', body: form });
      return response.json();
    },

    /**
     * @example
     * ```ts
     * const { files } = await oss.list({ limit: 20 });
     * ```
     */
    async list({ limit, offset }: OssListInput = {}): Promise<OssListResult> {
      const params = new URLSearchParams();
      if (limit !== undefined) params.set('limit', String(limit));
      if (offset !== undefined) params.set('offset', String(offset));
      const query = params.toString();
      const response = await request(query ? `${FILES_PATH}?${query}` : FILES_PATH);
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
      await request(`${FILES_PATH}/${encodeURIComponent(fileId)}`, { method: 'DELETE' });
    },
  };
}
