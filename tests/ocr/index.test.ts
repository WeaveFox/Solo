import { describe, it } from 'vitest';
import { createOcr } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createOcr', () => {
  setupCloudMocks();

  const recognition = {
    text: 'Total: $10', scene: 'receipt', usage: { inputTokens: 10, outputTokens: 4, totalTokens: 14 },
  };

  it.each([
    ['an image URL', { image: 'https://example.test/photo.png' }],
    ['a data URI with options', { image: 'data:image/png;base64,AA==', scene: 'receipt', prompt: 'Include the total' }],
  ])('recognizes text from %s', async (_label, input) => {
    await expectPost('/ocr/recognitions', createOcr().recognize, input, recognition);
  });
});
