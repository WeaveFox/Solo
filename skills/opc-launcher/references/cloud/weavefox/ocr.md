# ocr — OCR image recognition

Extract text from an image; the platform picks the best model and prompt for the scene.

## Weaver SDK (Recommended)

Enable `ocr` for the app. Use the SDK in an Agentbase cloud function; it reads the injected `WEAVEFOX_API_KEY` automatically.

```js
import { createOcr } from '@weavefox/weaver';

const ocr = createOcr();
const { text } = await ocr.recognize({ image: imageUrl });
```

Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Request

`POST /api/v1/cloud/ocr/recognitions` (scope `cloud:ocr:recognize`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `image` | body | string | Yes | Image URL or base64 data URI |
| `scene` | body | string | No | Scene ID: pre-tuned model + prompt for your use case |
| `prompt` | body | string | No | Custom prompt; auto-supplemented when `scene` is present, or overrides it |

## Response

| Field | Type | Description |
|---|---|---|
| `text` | string | Extracted text |
| `scene` | string | Scene applied |
| `usage.inputTokens` | number | Input tokens |
| `usage.outputTokens` | number | Output tokens |
| `usage.totalTokens` | number | Total tokens |

```json
{ "text": "…", "scene": "…", "usage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0 } }
```

Responses never include a model identifier.

## Errors

- `image` not a URL / base64 data URI → 400
- URL rejected by the platform's URL safety rules → 400
- Content violates policy → 403 `content_filtered`
- Upstream recognition failure → 500

## Scenarios

- Extract text from screenshots, receipts, forms
- Pair with the `oss` service: upload the image, pass its public URL here

## Metering

counter: a successful call charges 1. Monthly: workspace pool 500 / app 100; qps 5 / qpm 60.
