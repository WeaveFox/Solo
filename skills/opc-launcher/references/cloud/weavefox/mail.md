# mail — email (unified template)

Send an email rendered through the platform's unified template (the app name and app share link are injected automatically).

## Weaver SDK (Recommended)

Enable `mail` for the app. Use the SDK in an Agentbase cloud function; it reads the injected app-bound `WEAVEFOX_API_KEY` automatically.

```js
import { createMail } from '@weavefox/weaver';

const mail = createMail();
const { messageId } = await mail.send({ to: 'reader@example.com', title: 'Welcome', content: 'Thanks for joining.' });
```

Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Request

`POST /api/v1/cloud/mail/messages` (scope `cloud:mail:send`)

Requires an **app-bound key** (a workspace key has no source-app semantics → 400).

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | string | Yes | Recipient email |
| `title` | body | string | No | Template title |
| `content` | body | string | No | Template body |
| `btnText` | body | string | No | Template button text |
| `btnLink` | body | string | No | Template button link (may be null) |

`btnLink` rules: protocol-relative URLs (`//`) are rejected; in-app paths (leading `/` `#` `?`) resolve against the current app's origin and are rejected on mismatch; absolute URLs must be published WeaveFox app domains. The fields `subject` / `html` / `text` are not accepted (400) — the unified template covers title/content.

## Response

| Field | Type | Description |
|---|---|---|
| `messageId` | string | Message ID |
| `accepted` | string[] | Recipients accepted |
| `rejected` | string[] | Recipients rejected |

```json
{ "messageId": "…", "accepted": ["a@x.com"], "rejected": [] }
```

## Errors

- Missing source app → 400
- Invalid `to` / `btnLink` → 400
- Content violates policy → 400
- SMTP send failure → 500 (the upstream error message is passed through)

## Scenarios

- Notification / verification / marketing emails from your app
- Pair with a cloud function: business event → send mail

## Metering

counter: a successful send charges 1. Monthly: workspace pool 1,000 / app 200; qps 5 / qpm 120.
