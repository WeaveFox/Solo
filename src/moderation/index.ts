import { createCloudClient } from '../utils/cloud';

export type ModerationInput =
  | { text: string; imageUrls?: string[] }
  | { text?: string; imageUrls: string[] };

export interface ModerationResult {
  safe: boolean;
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createModeration } from '@weavefox/weaver';
 * const { safe } = await createModeration().check({ text: 'Hello world' });
 * ```
 */
export function createModeration() {
  const { post } = createCloudClient('Moderation');

  return {
    /**
     * Checks text and/or public image URLs. Blocked content returns `safe: false`.
     * @example
     * ```ts
     * const { safe } = await moderation.check({ imageUrls: [imageUrl] });
     * ```
     */
    check(input: ModerationInput): Promise<ModerationResult> {
      return post('/moderations', input);
    },
  };
}
