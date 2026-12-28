# mail — 邮件（统一模板）

发送经平台统一模板渲染的邮件（应用名与应用分享链接自动注入）。

## Solo SDK（推荐）

为应用启用 `mail`。在 Agentbase 云函数中使用 SDK；它自动读取注入的应用绑定 `WEAVEFOX_API_KEY`。

```js
import { createMail } from '@weavefox/solo';

const mail = createMail();
const { messageId } = await mail.send({ to: 'reader@example.com', title: 'Welcome', content: 'Thanks for joining.' });
```

HTTP 失败抛出 `CloudError`，含 `status` 与可选的平台 `code`。

## 请求

`POST /api/v1/cloud/mail/messages`（scope `cloud:mail:send`）

要求**应用绑定密钥**（工作区密钥没有源应用语义 → 400）。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `to` | body | string | Yes | 收件邮箱 |
| `title` | body | string | Yes | 模板标题（≤ 120 字符） |
| `content` | body | string | Yes | 模板正文（非空，≤ 5000 字符） |
| `btnText` | body | string | No | 模板按钮文本（默认 `去查看`） |
| `btnLink` | body | string | No | 模板按钮链接（可为 null） |

`btnLink` 规则：协议相对 URL（`//`）被拒绝；应用内路径（以 `/` `#` `?` 开头）基于当前应用的 origin 解析，且要求应用已发布；绝对 URL 必须是已发布的 WeaveFox 应用域名。`subject` / `html` / `text` 字段不被接受（400）——统一模板覆盖 title/content。

## 响应

| 字段 | 类型 | 说明 |
|---|---|---|
| `messageId` | string | 消息 ID |
| `accepted` | string[] | 接受的收件人 |
| `rejected` | string[] | 拒绝的收件人 |

```json
{ "messageId": "…", "accepted": ["a@x.com"], "rejected": [] }
```

## 错误

- 缺失源应用 → 400
- `to` / `btnLink` 无效 → 400
- 内容违反策略 → 400
- SMTP 发送失败 → 502；SMTP 超时 → 504（透传上游错误消息）

## 场景

- 来自应用的通知 / 验证 / 营销邮件
- 与云函数配合：业务事件 → 发送邮件
