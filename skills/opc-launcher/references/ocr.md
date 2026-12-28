# ocr — OCR 图像识别

从图片提取文本；平台为场景挑选最佳模型与提示词。

## Solo SDK（推荐）

为应用启用 `ocr`。在 Agentbase 云函数中使用 SDK；它自动读取注入的 `WEAVEFOX_API_KEY`。

```js
import { createOcr } from '@weavefox/solo';

const ocr = createOcr();
const { text } = await ocr.recognize({ image: imageUrl });
```

HTTP 失败抛出 `CloudError`，含 `status` 与可选的平台 `code`。

## 请求

`POST /api/v1/cloud/ocr/recognitions`（scope `cloud:ocr:recognize`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `image` | body | string | Yes | 图片 URL 或 base64 data URI |
| `scene` | body | string | No | 场景 ID：针对你的用例预调的模型 + 提示词 |
| `prompt` | body | string | No | 自定义提示词；`scene` 存在时追加到场景提示词，否则原样使用 |

## 响应

| 字段 | 类型 | 说明 |
|---|---|---|
| `text` | string | 提取的文本 |
| `scene` | string | 应用的场景 |
| `usage.inputTokens` | number | 输入 token |
| `usage.outputTokens` | number | 输出 token |
| `usage.totalTokens` | number | 总 token |

```json
{ "text": "…", "scene": "…", "usage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0 } }
```

响应永不包含模型标识。

## 错误

- `image` 不是 URL / base64 data URI → 400
- 不支持的 `scene` → 400
- URL 被平台 URL 安全规则拒绝 → 400
- 内容违反策略 → 403 `content_filtered`
- 服务暂时不可用 → 503 `service_unavailable`
- 上游识别失败 → 502；上游超时 → 504

## 场景

- 从截图、票据、表单提取文本
- 与 `oss` 服务配合：上传图片，将其公开 URL 传到这里
