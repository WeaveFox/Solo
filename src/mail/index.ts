import { createCloudClient } from '../utils/cloud';

export interface MailInput {
  to: string;
  title: string;
  content: string;
  btnText?: string;
  btnLink?: string | null;
}

export interface MailResult {
  messageId: string;
  accepted: string[];
  rejected: string[];
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createMail } from '@weavefox/weaver';
 * const { messageId } = await createMail().send({ to: 'reader@example.com', title: 'Welcome', content: 'Thanks for joining.' });
 * ```
 */
export function createMail() {
  const { post } = createCloudClient('Mail');

  return {
    /**
     * Sends an email using the app's template and requires an app-bound key.
     * @example
     * ```ts
     * const { accepted } = await mail.send({ to, title: 'Welcome', content: 'Thanks for joining.' });
     * ```
     */
    send(input: MailInput): Promise<MailResult> {
      return post('/mail/messages', input);
    },
  };
}
