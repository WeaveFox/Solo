import { createCloudClient } from '../utils/cloud';

export interface ImagesGenerateInput {
  prompt: string;
  n?: number;
  width?: number;
  height?: number;
  format?: 'webp' | 'png' | 'jpeg';
  negative_prompt?: string;
}

export interface ImagesEditInput extends ImagesGenerateInput {
  /** Reference image URL or base64 data URI. */
  image: string;
}

export interface ImagesResult {
  urls: string[];
  meta: { width: number; height: number; format: string };
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createImages } from '@weavefox/weaver';
 * const { urls } = await createImages().generate({ prompt: 'A mountain at sunrise' });
 * ```
 */
export function createImages() {
  const { post } = createCloudClient('Images');

  return {
    /**
     * Generates images from a text prompt.
     * @example
     * ```ts
     * const { urls } = await images.generate({ prompt: 'A mountain at sunrise', format: 'png' });
     * ```
     */
    generate(input: ImagesGenerateInput): Promise<ImagesResult> {
      return post('/images/generations', input);
    },

    /**
     * Edits a reference image using a text prompt.
     * @example
     * ```ts
     * const { urls } = await images.edit({ image: imageUrl, prompt: 'Make the sky overcast' });
     * ```
     */
    edit(input: ImagesEditInput): Promise<ImagesResult> {
      return post('/images/edits', input);
    },
  };
}
