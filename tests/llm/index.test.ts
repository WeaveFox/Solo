import { describe, expect, it } from 'vitest';
import { CloudError, createLlm, type LlmInput, type LlmResult } from '../../src';
import { mockFetch, setupCloudMocks } from '../utils/cloud.mock';

const chatUrl = 'https://www.weavefox.cn/api/v1/cloud/llm/chat/completions';
const input: LlmInput = {
  messages: [
    { role: 'system', content: 'Keep it short.' },
    { role: 'user', content: 'Say hello.' },
  ],
};
const completion: LlmResult = {
  id: 'chat-1',
  object: 'chat.completion',
  choices: [{ index: 0, message: { role: 'assistant', content: 'Hello!' }, finish_reason: 'stop' }],
  usage: { prompt_tokens: 8, completion_tokens: 2, total_tokens: 10 },
};

describe('createLlm', () => {
  setupCloudMocks();

  it('sends the text history and returns the bare completion', async () => {
    const fetch = mockFetch(Response.json(completion));
    await expect(createLlm().chat(input)).resolves.toEqual(completion);

    expect(fetch).toHaveBeenCalledExactlyOnceWith(chatUrl, expect.objectContaining({ method: 'POST', redirect: 'error' }));
    const init = fetch.mock.calls[0][1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer test-key');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Accept')).toBe('application/json');
    expect(JSON.parse(init?.body as string)).toEqual({ ...input, stream: false });
  });

  it('returns the untouched SSE response with the upstream body still open', async () => {
    const events = ': heartbeat\n\ndata: {"choices":[{"delta":{"content":"Hello!"}}]}\n\n'
      + 'data: {"choices":[],"usage":{"total_tokens":10}}\n\ndata: [DONE]\n\n';
    const bytes = new TextEncoder().encode(events);
    const { readable, writable } = new TransformStream<Uint8Array>();
    const upstream = new Response(readable, { headers: { 'Content-Type': 'text/event-stream' } });
    const fetch = mockFetch(upstream);
    const { signal } = new AbortController();

    const response = await createLlm().stream(input, { signal });
    expect(response).toBe(upstream);
    expect(response.bodyUsed).toBe(false);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(chatUrl, expect.objectContaining({ method: 'POST', signal }));
    const init = fetch.mock.calls[0][1];
    expect(new Headers(init?.headers).get('Accept')).toBe('text/event-stream');
    expect(JSON.parse(init?.body as string)).toEqual({ ...input, stream: true });

    const text = response.text();
    const writer = writable.getWriter();
    await writer.write(bytes);
    await writer.close();
    await expect(text).resolves.toBe(events);
  });

  it.each(['chat', 'stream'] as const)('reports OpenAI-shaped HTTP failures from %s as CloudError', async (method) => {
    mockFetch(Response.json({
      error: { type: 'permission_error', message: 'Content blocked', code: 'content_filtered' },
    }, { status: 403 }));

    const error = await createLlm()[method](input).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ status: 403, code: 'content_filtered', message: 'Content blocked' });
  });
});
