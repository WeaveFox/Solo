# dingtalk-notify — 钉钉通知

以三种消息形式发送钉钉机器人消息：通过你提供的机器人 webhook（proxy）或平台预配置的机器人 webhook（vault）。所有端点均为 `POST` 请求 `/api/v1/cloud/dingtalk-notify/<action>`。

## 发送消息（统一）

`POST /api/v1/cloud/dingtalk-notify/messages`（scope `cloud:dingtalk-notify:send`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `type` | body | string | Yes | `text` \| `markdown` \| `actionCard` |
| `content` | body | string | Yes | 消息内容（`markdown` 时为 markdown 源文本） |
| `title` | body | string | No | 消息标题（`markdown` / `actionCard`；默认为 `通知`） |
| `picUrl` | body | string | No | 图片 URL（`actionCard`） |
| `messageUrl` | body | string | No | 整卡跳转 URL（`actionCard`） |
| `singleTitle` / `singleURL` | body | string | No | 单按钮跳转（`actionCard`） |
| `atMobiles` | body | string[] | No | @提及的手机号（`text` / `markdown`） |
| `isAtAll` | body | boolean | No | @所有人（`text` / `markdown`） |
| `webhookId` | body | string | No | vault 机器人引用（发送模式字段） |
| `webhook` | body | string | No | proxy 机器人 webhook（发送模式字段） |
| `secret` | body | string | No | proxy 机器人加签密钥 |

## 文本快捷端点

`POST /api/v1/cloud/dingtalk-notify/messages/text`（scope `cloud:dingtalk-notify:send-text`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `content` | body | string | Yes | 消息文本 |
| `atMobiles` | body | string[] | No | @提及的手机号 |
| `isAtAll` | body | boolean | No | @所有人 |

## Markdown 快捷端点

`POST /api/v1/cloud/dingtalk-notify/messages/markdown`（scope `cloud:dingtalk-notify:send-markdown`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `title` | body | string | Yes | 消息标题 |
| `content` | body | string | Yes | Markdown 源文本 |
| `atMobiles` | body | string[] | No | @提及的手机号 |
| `isAtAll` | body | boolean | No | @所有人 |

## Card 快捷端点

`POST /api/v1/cloud/dingtalk-notify/messages/card`（scope `cloud:dingtalk-notify:send-card`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `title` | body | string | Yes | 卡片标题 |
| `content` | body | string | Yes | 卡片正文（markdown） |
| `btnTitle` | body | string | Yes | 按钮文本 |
| `btnUrl` | body | string | Yes | 按钮 URL |
| `picUrl` | body | string | No | 卡片图片 URL |
| `messageUrl` | body | string | No | 整条消息块的跳转 URL |

所有端点——统一端点与快捷端点——都接受发送模式字段 `webhookId`、`webhook`、`secret`；快捷端点与统一端点语义和响应相同。

## 两种发送模式

- **Proxy**：传 `webhook`（+ 可选 `secret` 用于加签）。webhook 必须是钉钉官方机器人地址（`https://oapi.dingtalk.com/robot/send…`）；其他地址以 400 拒绝。
- **Vault**：省略 `webhook`（或传 `webhookId`）。使用该密钥归属者在平台预配置的机器人 webhook；未配置 → 400。

## 响应

| 字段 | 类型 | 说明 |
|---|---|---|
| `errcode` | number | 0 = 已送达 |
| `errmsg` | string | 上游状态消息 |

```json
{ "errcode": 0, "errmsg": "ok" }
```

## 错误

- 必填字段缺失 → 400
- `webhook` 地址无效 → 400
- vault 模式但未配置 webhook → 400
- 内容违反策略 → 400 `content_filtered`
- 上游 `errcode != 0` → 502（透传上游 `errmsg`）；上游超时 → 504

## 场景

- 构建/CI 结果通知到团队群
- 业务事件告警（订单、审批、监控）
