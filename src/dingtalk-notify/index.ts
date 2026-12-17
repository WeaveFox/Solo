import { createCloudClient } from '../utils/cloud';

export interface DingTalkNotifyInput {
  type: 'text' | 'markdown' | 'link' | 'actionCard';
  content: string;
  title?: string;
  picUrl?: string;
  messageUrl?: string;
  singleTitle?: string;
  singleURL?: string;
  atMobiles?: string[];
  isAtAll?: boolean;
  webhookId?: string;
  webhook?: string;
  secret?: string;
}

export interface DingTalkNotifyResult {
  errcode: number;
  errmsg: string;
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createDingTalkNotify } from '@weavefox/weaver';
 * const { errcode } = await createDingTalkNotify().send({ type: 'text', content: 'Build completed.' });
 * ```
 */
export function createDingTalkNotify() {
  const { post } = createCloudClient('DingTalk Notify');

  return {
    /**
     * Sends through a configured Vault robot, or through a supplied webhook.
     * @example
     * ```ts
     * await dingTalkNotify.send({ type: 'markdown', title: 'Build', content: 'Build **passed**.' });
     * ```
     */
    send(input: DingTalkNotifyInput): Promise<DingTalkNotifyResult> {
      return post('/dingtalk-notify/messages', input);
    },
  };
}
