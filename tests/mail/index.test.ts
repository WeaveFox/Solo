import { describe, it } from 'vitest';
import { createMail } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createMail', () => {
  setupCloudMocks();

  it('sends a templated email and preserves a null button link', async () => {
    await expectPost('/mail/messages', createMail().send,
      { to: 'reader@example.test', title: 'Welcome', content: 'Hello', btnText: 'Open', btnLink: null },
      { messageId: 'message-1', accepted: ['reader@example.test'], rejected: [] });
  });

  it('sends mail and returns the rejected list', async () => {
    await expectPost('/mail/messages', createMail().send,
      { to: 'reader@example.test', title: 'Welcome', content: 'Hello' },
      { messageId: 'message-2', accepted: [], rejected: ['reader@example.test'] });
  });
});
