import { createCloudClient } from '../utils/cloud';

export interface AudioInput {
  /** Audio URL (recommended) or base64 data URI. */
  audio: string;
  /** Instruction for transcription. */
  prompt: string;
  scene?: string;
}

export interface AudioResult {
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
 * import { createAudio } from '@weavefox/weaver';
 * const { text } = await createAudio().transcribe({ audio: audioUrl, prompt: 'Transcribe the audio' });
 * ```
 */
export function createAudio() {
  const { post } = createCloudClient('Audio');

  return {
    /**
     * Transcribes audio to text. Prefer a URL over a base64 data URI.
     * @example
     * ```ts
     * const { text, usage } = await audio.transcribe({ audio: audioUrl, prompt: 'Transcribe the audio' });
     * ```
     */
    transcribe(input: AudioInput): Promise<AudioResult> {
      return post('/audio/transcriptions', input);
    },
  };
}
