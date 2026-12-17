import { createCloudClient } from '../utils/cloud';

export interface OcrInput {
  /** Image URL or base64 data URI. */
  image: string;
  scene?: string;
  prompt?: string;
}

export interface OcrResult {
  text: string;
  scene: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createOcr } from '@weavefox/weaver';
 * const { text } = await createOcr().recognize({ image: imageUrl });
 * ```
 */
export function createOcr() {
  const { post } = createCloudClient('OCR');

  return {
    /**
     * Extracts text from an image URL or base64 data URI.
     * @example
     * ```ts
     * const { text } = await ocr.recognize({ image: imageUrl, prompt: 'Extract the invoice number' });
     * ```
     */
    recognize(input: OcrInput): Promise<OcrResult> {
      return post('/ocr/recognitions', input);
    },
  };
}
