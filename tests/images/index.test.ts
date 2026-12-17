import { describe, it } from 'vitest';
import { createImages } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createImages', () => {
  setupCloudMocks();

  const imageResult = {
    urls: ['https://example.test/output.png'], meta: { width: 800, height: 600, format: 'png' },
  };

  it.each([
    ['a prompt alone', { prompt: 'A mountain' }],
    ['platform options', { prompt: 'A mountain', n: 1, width: 800, height: 600, format: 'png' as const, negative_prompt: 'text' }],
  ])('generates images with %s', async (_label, input) => {
    await expectPost('/images/generations', createImages().generate, input, imageResult);
  });

  it('edits an image using the reference image', async () => {
    await expectPost('/images/edits', createImages().edit,
      { prompt: 'Change the background', image: 'https://example.test/input.png' }, imageResult);
  });
});
