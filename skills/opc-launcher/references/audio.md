# audio — 音频转写

将音频转写为文本。

## Solo SDK（推荐）

为应用启用 `audio`。在 Agentbase 云函数中使用 SDK；它自动读取注入的 `WEAVEFOX_API_KEY`。

```js
import { createAudio } from '@weavefox/solo';

const audio = createAudio();
const { text } = await audio.transcribe({ audio: audioUrl, prompt: 'Transcribe the audio' });
```

HTTP 失败抛出 `CloudError`，含 `status` 与可选的平台 `code`。

## 请求

`POST /api/v1/cloud/audio/transcriptions`（scope `cloud:audio:transcribe`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `audio` | body | string | Yes | 音频 URL 或 base64 data URI |
| `scene` | body | string | No | 场景 ID |
| `prompt` | body | string | Yes | 转写指令；必须非空 |

**建议**：通过 **URL** 传音频（例如先用 `oss` 服务上传）——base64 data URI 会膨胀请求体，对真实音频文件不实用。

## 响应

| 字段 | 类型 | 说明 |
|---|---|---|
| `text` | string | 转写文本 |
| `scene` | string | 应用的场景 |
| `usage.inputTokens` | number | 输入 token |
| `usage.outputTokens` | number | 输出 token |
| `usage.totalTokens` | number | 总 token |

```json
{ "text": "…", "scene": "…", "usage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0 } }
```

响应永不包含模型标识。

## 错误

- `prompt` 缺失或为空 → 400
- `audio` 不是 URL / base64 data URI → 400
- 不支持的 `scene` → 400
- URL 被平台 URL 安全规则拒绝 → 400
- 上游转写失败 → 502；上游超时 → 504

## 场景

- 转写通过 `oss` 服务存储的语音便签 / 会议录音
