# images — 图片生成与编辑

从文本提示词生成图片，或从参考图 + 提示词编辑图片。

## Solo SDK（推荐）

为应用启用 `images`。在 Agentbase 云函数中使用 SDK；它自动读取注入的 `WEAVEFOX_API_KEY`。

```js
import { createImages } from '@weavefox/solo';

const images = createImages();
const { urls } = await images.generate({ prompt: 'A mountain at sunrise' });
const { urls: editedUrls } = await images.edit({ image: urls[0], prompt: 'Make the sky overcast' });
```

HTTP 失败抛出 `CloudError`，含 `status` 与可选的平台 `code`。

## 生成图片

`POST /api/v1/cloud/images/generations`（scope `cloud:images:generate`）

## 请求

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `prompt` | body | string | Yes | 文本描述 |
| `n` | body | number | No | 图片数量，默认 1 |
| `width` | body | number | No | 宽度（px），默认 1000 |
| `height` | body | number | No | 高度（px），默认 800 |
| `format` | body | string | No | `webp`（默认）\| `png` \| `jpeg` |
| `negative_prompt` | body | string | No | 负向提示词 |

## 编辑图片

`POST /api/v1/cloud/images/edits`（scope `cloud:images:edit`）

参数与生成相同，另加：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `image` | body | string | Yes | 参考图 URL 或 base64 data URI |

## 响应（两个 action）

| 字段 | 类型 | 说明 |
|---|---|---|
| `urls` | string[] | 生成图片的 URL（托管在平台） |
| `meta.width` | number | 图片宽度（px） |
| `meta.height` | number | 图片高度（px） |
| `meta.format` | string | 图片格式 |

```json
{ "urls": ["https://…"], "meta": { "width": 1000, "height": 800, "format": "webp" } }
```

响应永不包含模型标识。模型由平台决定——模型选择不属于 API 的一部分。`meta` 报告实际结果；部分模型可能调整尺寸或输出格式。

## 错误

- `prompt`（generate）/ `image`（edit）缺失 → 400
- `image` 不是 URL / base64 data URI → 400
- URL 被平台 URL 安全规则拒绝 → 400
- 提示词或生成内容违反策略 → 403 `content_filtered`
- 服务暂时不可用 → 503 `service_unavailable`
- 平台运维禁用模型池 → 403 `service_disabled`
- 上游生成失败 → 502；上游超时 → 504

## 场景

- 为应用内容生成插图 / 封面 / 图标
- 通过 `edits` action + 参考图做风格迁移或编辑
- 需要将结果重新托管到自己的文件列表时，与 `oss` 配合
