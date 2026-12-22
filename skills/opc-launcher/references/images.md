# images — image generation & editing

Generate images from a text prompt, or edit images from a reference image + prompt.

## Weaver SDK (Recommended)

Enable `images` for the app. Use the SDK in an Agentbase cloud function; it reads the injected `WEAVEFOX_API_KEY` automatically.

```js
import { createImages } from '@weavefox/weaver';

const images = createImages();
const { urls } = await images.generate({ prompt: 'A mountain at sunrise' });
const { urls: editedUrls } = await images.edit({ image: urls[0], prompt: 'Make the sky overcast' });
```

Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Generate an image

`POST /api/v1/cloud/images/generations` (scope `cloud:images:generate`)

## Request

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `prompt` | body | string | Yes | Text description |
| `n` | body | number | No | Number of images, default 1 |
| `width` | body | number | No | Width in px, default 1000 |
| `height` | body | number | No | Height in px, default 800 |
| `format` | body | string | No | `webp` (default) \| `png` \| `jpeg` |
| `negative_prompt` | body | string | No | Negative prompt |

## Edit an image

`POST /api/v1/cloud/images/edits` (scope `cloud:images:edit`)

Same parameters as generate, plus:

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `image` | body | string | Yes | Reference image URL or base64 data URI |

## Response (both actions)

| Field | Type | Description |
|---|---|---|
| `urls` | string[] | URLs of the generated images (hosted on the platform) |
| `meta.width` | number | Image width in px |
| `meta.height` | number | Image height in px |
| `meta.format` | string | Image format |

```json
{ "urls": ["https://…"], "meta": { "width": 1000, "height": 800, "format": "webp" } }
```

Responses never include a model identifier. The platform resolves the model — model selection is not part of the API. `meta` reports the actual result; some models may adjust dimensions or output format.

## Errors

- Missing `prompt` (generate) / `image` (edit) → 400
- `image` not a URL / base64 data URI → 400
- URL rejected by the platform's URL safety rules → 400
- Prompt or generated content violates policy → 403 `content_filtered`
- Service temporarily unavailable → 503 `service_unavailable`
- Model pool disabled by platform ops → 403 `service_disabled`
- Upstream generation failure → 502; upstream timeout → 504

## Scenarios

- Illustrations / covers / icons for your app's content
- Style transfer or editing via the `edits` action with a reference image
- Pair with `oss` if you need to re-host results under your own file list
