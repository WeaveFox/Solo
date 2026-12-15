# llm — chat completions (OpenAI-compatible)

OpenAI-compatible chat endpoint, including SSE streaming. Point any OpenAI SDK at the base URL and this path.

`POST /api/v1/cloud/llm/chat/completions` (scope `cloud:llm:chat`)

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

`stream: true` returns SSE `chat.completion.chunk` frames (text deltas as they arrive), a final frame with `finish_reason`, a usage frame (`choices: []`), then `data: [DONE]`. A heartbeat comment keeps proxies from idling out. Total upstream timeout is 240 s (exceeded → 504).

## Errors

Errors use the OpenAI error shape `{ "error": { message, type, code } }` (not the platform error object — this endpoint is OpenAI-compatible by contract).

- Multimodal message parts → 400
- Content violates policy (input) → 403 `content_filtered`
- Model pool disabled by platform ops → 403 `model_pool_not_configured`
- Rate limit / monthly token quota exhausted → 429
- Upstream timeout → 504

## Scenarios

- Any OpenAI-SDK integration: chat UIs, summarization, agents
- Streaming chat frontends (SSE passthrough)

## Metering

tokens counter, **charged after success by actual usage**. Monthly: workspace pool 2,000,000 / app 500,000 tokens.
