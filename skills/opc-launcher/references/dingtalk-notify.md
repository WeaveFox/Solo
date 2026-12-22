# dingtalk-notify — DingTalk notifications

Send DingTalk robot messages in three message forms, either through a robot webhook you supply (proxy) or one pre-configured on the platform (vault). All endpoints are `POST` on `/api/v1/cloud/dingtalk-notify/<action>`.

## Send a message (unified)

`POST /api/v1/cloud/dingtalk-notify/messages` (scope `cloud:dingtalk-notify:send`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | string | Yes | `text` \| `markdown` \| `actionCard` |
| `content` | body | string | Yes | Message content (markdown source for `markdown`) |
| `title` | body | string | No | Message title (`markdown` / `actionCard`; defaults to `通知`) |
| `picUrl` | body | string | No | Image URL (`actionCard`) |
| `messageUrl` | body | string | No | Click-through URL for the whole card (`actionCard`) |
| `singleTitle` / `singleURL` | body | string | No | Single-button jump (`actionCard`) |
| `atMobiles` | body | string[] | No | @-mention phone numbers (`text` / `markdown`) |
| `isAtAll` | body | boolean | No | @-everyone (`text` / `markdown`) |
| `webhookId` | body | string | No | Vault robot reference (send-mode field) |
| `webhook` | body | string | No | Proxy robot webhook (send-mode field) |
| `secret` | body | string | No | Proxy robot signing secret |

## Text shortcut

`POST /api/v1/cloud/dingtalk-notify/messages/text` (scope `cloud:dingtalk-notify:send-text`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `content` | body | string | Yes | Message text |
| `atMobiles` | body | string[] | No | @-mention phone numbers |
| `isAtAll` | body | boolean | No | @-everyone |

## Markdown shortcut

`POST /api/v1/cloud/dingtalk-notify/messages/markdown` (scope `cloud:dingtalk-notify:send-markdown`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | string | Yes | Message title |
| `content` | body | string | Yes | Markdown source |
| `atMobiles` | body | string[] | No | @-mention phone numbers |
| `isAtAll` | body | boolean | No | @-everyone |

## Card shortcut

`POST /api/v1/cloud/dingtalk-notify/messages/card` (scope `cloud:dingtalk-notify:send-card`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | string | Yes | Card title |
| `content` | body | string | Yes | Card body (markdown) |
| `btnTitle` | body | string | Yes | Button text |
| `btnUrl` | body | string | Yes | Button URL |
| `picUrl` | body | string | No | Card image URL |
| `messageUrl` | body | string | No | Click-through URL for the whole message block |

All endpoints — unified and shortcuts — accept the send-mode fields `webhookId`, `webhook`, and `secret`; shortcuts use the same semantics and response as the unified endpoint.

## Two send modes

- **Proxy**: pass `webhook` (+ optional `secret` for signing). The webhook must be an official DingTalk robot address (`https://oapi.dingtalk.com/robot/send…`); other addresses are rejected with 400.
- **Vault**: omit `webhook` (or pass `webhookId`). Uses the robot webhook pre-configured on the platform by the key's owner; if none is configured → 400.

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
- Vault mode with no configured webhook → 400
- Content violates policy → 400 `content_filtered`
- Upstream `errcode != 0` → 502 (upstream `errmsg` passed through); upstream timeout → 504

## Scenarios

- Build/CI result notifications to a team group
- Business event alerts (orders, approvals, monitoring)
