import { createCloudClient } from '../utils/cloud';

const CHAT_PATH = '/llm/chat/completions';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmInput {
  /** Non-empty, text-only chat history. The platform selects the model. */
  messages: LlmMessage[];
}

export interface LlmResult {
  id: string;
  object: 'chat.completion';
  choices: {
    index: number;
    message: { role: 'assistant'; content: string };
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface LlmRequestOptions {
  signal?: AbortSignal;
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createLlm } from '@weavefox/weaver';
 * const { choices } = await createLlm().chat({
 *   messages: [{ role: 'user', content: 'Say hello' }],
 * });
 * ```
 */
export function createLlm() {
  const { request } = createCloudClient('LLM');

  function requestChat({ messages }: LlmInput, stream: boolean, options?: LlmRequestOptions) {
    return request(CHAT_PATH, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: stream ? 'text/event-stream' : 'application/json',
      },
      body: JSON.stringify({ messages, stream }),
      signal: options?.signal,
    });
  }

  return {
    /** Returns the complete chat response, including token usage. */
    async chat(input: LlmInput, options?: LlmRequestOptions): Promise<LlmResult> {
      const response = await requestChat(input, false, options);
      return response.json();
    },

    /** Returns the raw SSE response without reading or buffering its body. */
    stream(input: LlmInput, options?: LlmRequestOptions): Promise<Response> {
      return requestChat(input, true, options);
    },
  };
}
