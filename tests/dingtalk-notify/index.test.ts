import { describe, it } from 'vitest';
import { createDingTalkNotify } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createDingTalkNotify', () => {
  setupCloudMocks();

  const path = '/dingtalk-notify/messages';
  const delivered = { errcode: 0, errmsg: 'ok' };

  it('sends text through the default Vault robot', async () => {
    await expectPost(path, createDingTalkNotify().send, { type: 'text', content: 'Build completed.' }, delivered);
  });

  it('sends an action card through a selected Vault robot', async () => {
    await expectPost(path, createDingTalkNotify().send, {
      type: 'actionCard', title: 'Build', content: 'Build **passed**.', webhookId: 'ci-robot',
      singleTitle: 'View build', singleURL: 'https://example.test/builds/1',
    }, delivered);
  });

  it('passes proxy webhook and signing secret to the unified endpoint', async () => {
    await expectPost(path, createDingTalkNotify().send, {
      type: 'markdown', title: 'Build', content: 'Build **passed**.',
      webhook: 'https://oapi.dingtalk.com/robot/send?access_token=test-token', secret: 'test-secret',
    }, delivered);
  });
});
