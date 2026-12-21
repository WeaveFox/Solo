# llm — chat completions (OpenAI-compatible)

OpenAI-compatible chat endpoint, including SSE streaming.

## Weaver SDK (Recommended)

Enable LLM for the app, then use `createLlm()` from `@weavefox/weaver` inside an Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call LLM from the browser.

```js
import { createLlm } from '@weavefox/weaver';

const llm = createLlm();
const input = { messages: [{ role: 'user', content: 'Say hello' }] };
const { choices, usage } = await llm.chat(input);
const text = choices[0]?.message.content;
```

For a streaming handler, pass the upstream body through to the caller:

```js
const upstream = await llm.stream(input, { signal: request.signal });
return new Response(upstream.body, {
  headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
});
```

Both methods accept an optional `{ signal }`. HTTP failures throw `CloudError` with `status` and the platform `code` when present. Errors that occur after streaming begins stay in the SSE body.

For advanced workflows with an OpenAI-compatible community SDK, use `https://www.weavefox.cn/api/v1/cloud/llm` as the base URL (scope `cloud:llm:chat`).

## Request

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `messages` | body | `{role, content}[]` | Yes | Chat history, ≥ 1. **Text only** — multimodal parts are rejected with 400 |
| `stream` | body | boolean | No | `true` = SSE streaming |

Requests in the standard OpenAI SDK shape work as-is — fields beyond `messages` / `stream` (including `model` and the sampling settings) are ignored: the platform selects the model and sampling settings; responses never include a model identifier.

## Response (non-streaming)

Standard `chat.completion` structure:

| Field | Type | Description |
|---|---|---|
| `id` | string | Completion ID |
| `object` | string | `chat.completion` |
| `choices[].index` | number | Choice index |
| `choices[].message.role` | string | `assistant` |
| `choices[].message.content` | string | Generated text |
| `choices[].finish_reason` | string | `stop` etc. |
| `usage.prompt_tokens` | number | Input tokens |
| `usage.completion_tokens` | number | Output tokens |
| `usage.total_tokens` | number | Total tokens |

Responses never include a model identifier.

## Streaming

`stream: true` returns SSE `chat.completion.chunk` frames (text deltas as they arrive), a final frame with `finish_reason`, a usage frame (`choices: []`), then `data: [DONE]`. A heartbeat comment keeps proxies from idling out. Total upstream timeout is 240 s (exceeded → 504). If an error occurs after streaming has started, it is delivered as an SSE error frame `{ "error": { "message", "type": "api_error", "code": <status> } }` followed by `data: [DONE]`.

## Errors

Errors use the OpenAI error shape `{ "error": { message, type, code } }` (not the platform error object — this endpoint is OpenAI-compatible by contract).

- Missing/invalid `messages` or multimodal message parts → 400
- Content violates policy (input) → 403 `content_filtered`; (output) → 403 `content_filter` (non-streaming) or an SSE error frame (streaming)
- Model pool disabled by platform ops → 403 `service_disabled`
- Rate limited or token quota exhausted → 429
- Service temporarily unavailable → 503 `service_unavailable`
- Upstream failure → 500 `api_error`; upstream timeout → 504 `api_error`

## Scenarios

- Any OpenAI-SDK integration: chat UIs, summarization, agents
- Streaming chat frontends (SSE passthrough)
