import { describe, it } from 'vitest';
import { createModeration } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createModeration', () => {
  setupCloudMocks();

  it.each([
    ['text only', { text: 'User content' }, true],
    ['images only', { imageUrls: ['https://example.test/photo.png'] }, true],
    ['blocked content', { text: 'User content', imageUrls: ['https://example.test/photo.png'] }, false],
  ])('returns a moderation verdict for %s', async (_label, input, safe) => {
    await expectPost('/moderations', createModeration().check, input, { safe });
  });
});
