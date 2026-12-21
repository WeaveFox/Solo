# Scenario: Async notifications and background jobs

## What the user says

- "Send an email when someone signs up."
- "Notify the team when an order arrives."
- "Generate the report in the background."

Non-technical founders often expect these actions to happen instantly inside the request. Real systems need retries, deduplication, and failure visibility.

## What this really is

Work that talks to an external service or takes time should not block the user's request or disappear on failure:

- The request records the intent and returns quickly.
- A worker or scheduled task processes it.
- Failures retry with a limit and are recorded.
- The same event must not send the same notification twice.

Notification is a side effect of business state, not the business state itself.

## Questions to confirm in plain language

- Which events should trigger a notification or background job?
- Who receives it, and through which channel (email, chat, in-app)?
- Is it acceptable to send late? How many retries before giving up?
- What should happen if sending fails: retry later, alert an admin, or show in a list?
- Should duplicate triggers send again, or be deduplicated?
- Is the user allowed to opt out or change notification settings?

Defaults: record the event first, then send in the background; retry temporary failures a limited number of times; avoid sending the same notification twice; keep failed notifications visible; never fail the main business action because a notification failed.

## What the agent should default to

- Do not block the user request on email/chat/external API calls.
- Store a job record with status, attempts, last error, and next retry time.
- Mark each notification so retries and duplicate triggers do not send twice.
- Retry only transient failures; do not retry invalid input forever.
- Cap retries and surface permanently failed jobs to the operator.
- Keep credentials out of the browser.
- Respect user notification preferences and unsubscribe rules where required.
- Log enough context to find which event failed without exposing private content.

## Common traps

- Sending inside the request and failing the user action when the mail provider is down.
- A timeout after sending causes a retry that sends the same message twice.
- No retry: one transient failure loses the notification forever.
- Retrying forever and spamming a broken address.
- No way for the operator to see or replay failed jobs.
- Secrets hardcoded in the client or returned in logs.
- Sending notifications for events that were later cancelled or reverted.

## Minimum conceptual model

- **Event**: business event that happened (order paid, user signed up).
- **Job**: what to send, status (pending / processing / sent / failed), attempts, next retry.
- **Delivery result**: sent or failed, with failure reason.
- **Deduplication**: unique key per event + recipient + channel.
- **Operator visibility**: list failed jobs, inspect error, retry manually.

## Done when

- The user action completes even if the notification provider is slow or down.
- The same event is not sent twice after retries or duplicate triggers.
- Transient failures retry automatically with a limit.
- Permanently failed jobs are visible to an admin and can be retried.
- Sensitive content and credentials are not exposed in logs or client code.
- Cancelled or reverted business states do not trigger stale notifications.
