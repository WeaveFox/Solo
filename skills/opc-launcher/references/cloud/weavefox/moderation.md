# moderation — content moderation

Check text and/or images for policy-violating content (e.g. political, pornographic, or other restricted material) before you publish or display it.

## Weaver SDK (Recommended)

Enable `moderation` for the app. Use the SDK in an Agentbase cloud function; it reads the injected `WEAVEFOX_API_KEY` automatically.

```js
import { createModeration } from '@weavefox/weaver';

const moderation = createModeration();
const { safe } = await moderation.check({ text: 'Hello world' });
```

`safe: false` is a verdict, not an error. Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Request

`POST /api/v1/cloud/moderations` (scope `cloud:moderation:moderate`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `text` | body | string | No* | Text to check, ≤ 100,000 chars |
| `imageUrls` | body | string[] | No* | Public HTTP(S) URLs of images to check, ≤ 10, must be publicly reachable |

\* At least one of `text` / `imageUrls` is required, otherwise 400.

## Response

| Field | Type | Description |
|---|---|---|
| `safe` | boolean | `true` = content is safe; `false` = should be blocked |

```json
{ "safe": true }
```

## Errors

- Missing both `text` and `imageUrls` → 400
- Content violates policy → HTTP success is still returned with `safe: false` (a verdict, not an error)
- Upstream moderation unavailable → 503

## Scenarios

- Pre-check user-generated content before storing or displaying it
- Check uploaded images (pass their public URLs) before publishing

## Metering

counter: a completed call charges 1 (a "blocked" verdict is still a successful call). Monthly: workspace pool 10,000 / app 10,000.
