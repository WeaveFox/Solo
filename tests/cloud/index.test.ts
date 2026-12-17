import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudError, createAudio, createImages, createMail, createModeration, createOcr } from '../../src';

const cloudUrl = 'https://www.weavefox.cn/api/v1/cloud';
const recognition = {
  text: 'Hello', scene: 'default', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 },
};
const imageResult = {
  urls: ['https://example.test/output.png'], meta: { width: 800, height: 600, format: 'png' },
};

function mockFetch(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

async function expectPost<Input, Result>(
  path: string, call: (input: Input) => Promise<Result>, input: Input, result: Result,
) {
  const fetch = mockFetch(Response.json(result));
  await expect(call(input)).resolves.toEqual(result);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(`${cloudUrl}${path}`, expect.objectContaining({
    method: 'POST', redirect: 'error',
  }));
  const init = fetch.mock.calls[0][1];
  const headers = new Headers(init?.headers);
  expect(headers.get('Authorization')).toBe('Bearer test-key');
  expect(headers.get('Content-Type')).toBe('application/json');
  expect(JSON.parse(init?.body as string)).toEqual(input);
}

describe('cloud services', () => {
  beforeEach(() => vi.stubEnv('WEAVEFOX_API_KEY', 'test-key'));

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns a blocked moderation verdict instead of throwing', async () => {
    await expectPost('/moderations', createModeration().check,
      { text: 'User content', imageUrls: ['https://example.test/photo.png'] }, { safe: false });
  });

  it('recognizes text from an image', async () => {
    await expectPost('/ocr/recognitions', createOcr().recognize,
      { image: 'data:image/png;base64,AA==', scene: 'receipt', prompt: 'Include the total' }, recognition);
  });

  it('transcribes audio from a URL', async () => {
    await expectPost('/audio/transcriptions', createAudio().transcribe,
      { audio: 'https://example.test/audio.mp3' }, recognition);
  });

  it('generates images with the platform field names', async () => {
    await expectPost('/images/generations', createImages().generate,
      { prompt: 'A mountain', n: 1, width: 800, height: 600, format: 'png', negative_prompt: 'text' }, imageResult);
  });

  it('edits an image using the reference image', async () => {
    await expectPost('/images/edits', createImages().edit,
      { prompt: 'Change the background', image: 'https://example.test/input.png' }, imageResult);
  });

  it('sends a templated email and preserves a null button link', async () => {
    await expectPost('/mail/messages', createMail().send,
      { to: 'reader@example.test', title: 'Welcome', content: 'Hello', btnText: 'Open', btnLink: null },
      { messageId: 'message-1', accepted: ['reader@example.test'], rejected: [] });
  });

  it('reports the platform error message, HTTP status, and code', async () => {
    mockFetch(Response.json({ error: { message: 'Content blocked', code: 'content_filtered' } }, { status: 403 }));
    const error = await createImages().generate({ prompt: 'A sample prompt' }).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ name: 'CloudError', message: 'Content blocked', status: 403, code: 'content_filtered' });
  });

  it('reports the service and status for a non-JSON HTTP error', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }));
    await expect(createAudio().transcribe({ audio: 'https://example.test/audio.mp3' })).rejects.toMatchObject({
      message: 'WeaveFox Audio request failed (HTTP 502)', status: 502,
    });
  });

  it('rejects creation without the service key', () => {
    vi.stubEnv('WEAVEFOX_API_KEY', undefined);
    expect(createOcr).toThrow('WEAVEFOX_API_KEY');
  });

  it('rejects browser use even with a service key', () => {
    vi.stubGlobal('window', {});
    expect(createMail).toThrow('must be called from the server');
  });
});
