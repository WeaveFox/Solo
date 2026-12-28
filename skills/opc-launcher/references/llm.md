# llm — chat completions（OpenAI 兼容）

OpenAI 兼容的 chat 端点，含 SSE 流式。

## Solo SDK（推荐）

为应用启用 LLM，然后在 Agentbase 云函数中使用 `@weavefox/solo` 的 `createLlm()`。它读取平台注入的 `WEAVEFOX_API_KEY`；不要在 `envVars` 或 `secretVarNames` 中配置它，也不要从浏览器调用 LLM。

```js
import { createLlm } from '@weavefox/solo';

const llm = createLlm();
const input = { messages: [{ role: 'user', content: 'Say hello' }] };
const { choices, usage } = await llm.chat(input);
const text = choices[0]?.message.content;
```

流式处理时，将上游 body 透传给调用方：

```js
const upstream = await llm.stream(input, { signal: request.signal });
return new Response(upstream.body, {
  headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
});
```

两个方法都接受可选的 `{ signal }`。HTTP 失败抛出 `CloudError`，含 `status`，平台 `code` 存在时一并携带。流式开始后发生的错误留在 SSE body 内。

进阶场景使用 OpenAI 兼容的社区 SDK 时，以 `https://www.weavefox.cn/api/v1/cloud/llm` 作为 base URL（scope `cloud:llm:chat`）。

## 请求

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `messages` | body | `{role, content}[]` | Yes | 聊天历史，≥ 1。**仅文本**——多模态部分以 400 拒绝 |
| `stream` | body | boolean | No | `true` = SSE 流式 |

标准 OpenAI SDK 形状的请求可直接使用——`messages` / `stream` 之外的字段（包括 `model` 与采样设置）被忽略：模型与采样设置由平台选择；响应永不包含模型标识。

## 响应（非流式）

标准 `chat.completion` 结构：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | Completion ID |
| `object` | string | `chat.completion` |
| `choices[].index` | number | choices 索引 |
| `choices[].message.role` | string | `assistant` |
| `choices[].message.content` | string | 生成文本 |
| `choices[].finish_reason` | string | `stop` 等 |
| `usage.prompt_tokens` | number | 输入 token |
| `usage.completion_tokens` | number | 输出 token |
| `usage.total_tokens` | number | 总 token |

响应永不包含模型标识。

## 流式

`stream: true` 返回 SSE `chat.completion.chunk` 帧（文本增量随到达推送）、带 `finish_reason` 的最终帧、usage 帧（`choices: []`），然后是 `data: [DONE]`。心跳注释防止代理空闲断开。上游总超时 240 s（超过 → 504）。流式已开始后发生错误时，以 SSE 错误帧 `{ "error": { "message", "type": "api_error", "code": <status> } }` 送达，后跟 `data: [DONE]`。

## 错误

错误使用 OpenAI 错误形状 `{ "error": { message, type, code } }`（不是平台错误对象——本端点按契约 OpenAI 兼容）。

- `messages` 缺失/无效或多模态消息部分 → 400
- 内容违反策略（输入）→ 403 `content_filtered`；（输出）→ 403 `content_filter`（非流式）或 SSE 错误帧（流式）
- 平台运维禁用模型池 → 403 `service_disabled`
- 触发速率限制或 token 配额耗尽 → 429
- 服务暂时不可用 → 503 `service_unavailable`
- 上游失败 → 502 `api_error`；上游超时 → 504 `api_error`

## 场景

- 任何 OpenAI SDK 集成：chat UI、摘要、agent
- 流式 chat 前端（SSE 透传）
