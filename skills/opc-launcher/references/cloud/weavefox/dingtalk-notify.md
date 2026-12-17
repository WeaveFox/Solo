# dingtalk-notify — DingTalk notifications

Send DingTalk robot messages in four message forms, either through a robot webhook you supply (proxy) or one pre-configured on the platform (vault). All endpoints are `POST` under base `/api/v1/cloud/dingtalk-notify`.

## Weaver SDK (Recommended)

Enable `dingtalk-notify` for the app. Use the SDK in an Agentbase cloud function; it reads the injected `WEAVEFOX_API_KEY` automatically.

```js
import { createDingTalkNotify } from '@weavefox/weaver';

const dingTalkNotify = createDingTalkNotify();
const { errcode } = await dingTalkNotify.send({ type: 'text', content: 'Build completed.' });
```

`send()` accepts the WeaveFox payload (`type` and `content`), not a native DingTalk webhook body. It uses the configured Vault robot by default; pass `webhookId` to select one, or supply `webhook` and an optional `secret` for proxy mode. Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Send a message (unified)

`POST /messages` (scope `cloud:dingtalk-notify:send`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | string | Yes | `text` \| `markdown` \| `link` \| `actionCard` |
| `content` | body | string | Yes | Message content (markdown source for `markdown`) |
| `title` | body | string | No | Message title (`markdown` / `link` / `actionCard`) |
| `picUrl` | body | string | No | Image URL (`link` / `actionCard`) |
| `messageUrl` | body | string | No | Click-through URL (`link`) |
| `singleTitle` / `singleURL` | body | string | No | Single-button jump (`actionCard`) |
| `atMobiles` | body | string[] | No | @-mention phone numbers (`text`) |
| `isAtAll` | body | boolean | No | @-everyone (`text`) |
| `webhookId` | body | string | No | Vault robot reference (see send modes) |
| `webhook` | body | string | No | Proxy robot webhook (see send modes) |
| `secret` | body | string | No | Proxy robot signing secret |

## Text shortcut

`POST /messages/text` (scope `cloud:dingtalk-notify:send-text`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `content` | body | string | Yes | Message text |
| `atMobiles` | body | string[] | No | @-mention phone numbers |
| `isAtAll` | body | boolean | No | @-everyone |

## Markdown shortcut

`POST /messages/markdown` (scope `cloud:dingtalk-notify:send-markdown`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | string | Yes | Message title |
| `content` | body | string | Yes | Markdown source |

## Card shortcut

`POST /messages/card` (scope `cloud:dingtalk-notify:send-card`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | string | Yes | Card title |
| `content` | body | string | Yes | Card body (markdown) |
| `btnTitle` | body | string | Yes | Button text |
| `btnUrl` | body | string | Yes | Button URL |
| `picUrl` | body | string | No | Card image URL |
| `messageUrl` | body | string | No | Click-through URL for the whole message block |

Each shortcut takes only the fields of its message form (same semantics and response as the unified endpoint).

## Two send modes

- **Proxy**: pass `webhook` (+ optional `secret` for signing). The webhook must be an official DingTalk robot address (`https://oapi.dingtalk.com/robot/send…`); other addresses are rejected with 400.
- **Vault**: omit `webhook` (or pass `webhookId`). Uses the robot webhook pre-configured on the platform by the key's owner.

## Response

| Field | Type | Description |
|---|---|---|
| `errcode` | number | 0 = delivered |
| `errmsg` | string | Upstream status message |

```json
{ "errcode": 0, "errmsg": "ok" }
```

## Errors

- Missing required fields → 400
- Invalid `webhook` address → 400
- Content violates policy → 400
- Upstream `errcode != 0` → 500 (upstream `errmsg` passed through)

## Scenarios

- Build/CI result notifications to a team group
- Business event alerts (orders, approvals, monitoring)

## Metering

counter: a successful send charges 1. Monthly: workspace pool 10,000 / app 10,000; qpm 60, no per-second limit.
