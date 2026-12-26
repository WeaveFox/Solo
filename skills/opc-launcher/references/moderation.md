# moderation — 内容审核

在发布或展示前，检查文本和/或图片是否含违反策略的内容（如涉政、色情或其他受限内容）。

## Solo SDK（推荐）

为应用启用 `moderation`。在 Agentbase 云函数中使用 SDK；它自动读取注入的 `WEAVEFOX_API_KEY`。

```js
import { createModeration } from '@weavefox/solo';

const moderation = createModeration();
const { safe } = await moderation.check({ text: 'Hello world' });
```

`safe: false` 是判定结果，不是错误。HTTP 失败抛出 `CloudError`，含 `status` 与可选的平台 `code`。

## 请求

`POST /api/v1/cloud/moderations`（scope `cloud:moderation:moderate`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `text` | body | string | No* | 待检查文本，≤ 100,000 字符 |
| `imageUrls` | body | string[] | No* | 待检查图片的公网 HTTP(S) URL，≤ 10，必须公网可达 |

\* `text` / `imageUrls` 至少传一个，否则 400。

## 响应

| 字段 | 类型 | 说明 |
|---|---|---|
| `safe` | boolean | `true` = 内容安全；`false` = 应被拦截 |

```json
{ "safe": true }
```

## 错误

- `text` 与 `imageUrls` 均缺失 → 400
- 内容违反策略 → 仍返回 HTTP 成功，`safe: false`（判定结果，不是错误）
- 上游审核不可用 → 503

## 场景

- 存储或展示用户生成内容前预检
- 发布前检查上传的图片（传入其公开 URL）
