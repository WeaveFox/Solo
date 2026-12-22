# audio — audio transcription

Transcribe audio to text.

## Weaver SDK (Recommended)

Enable `audio` for the app. Use the SDK in an Agentbase cloud function; it reads the injected `WEAVEFOX_API_KEY` automatically.

```js
import { createAudio } from '@weavefox/weaver';

const audio = createAudio();
const { text } = await audio.transcribe({ audio: audioUrl, prompt: 'Transcribe the audio' });
```

Failed HTTP requests throw `CloudError` with `status` and an optional platform `code`.

## Request

`POST /api/v1/cloud/audio/transcriptions` (scope `cloud:audio:transcribe`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `audio` | body | string | Yes | Audio URL or base64 data URI |
| `scene` | body | string | No | Scene ID |
| `prompt` | body | string | Yes | Instruction for transcription; must be non-empty |

**Recommendation**: pass audio by **URL** (e.g. upload via the `oss` service first) — base64 data URIs bloat the request body and are impractical for real audio files.

## Response

| Field | Type | Description |
|---|---|---|
| `text` | string | Transcribed text |
| `scene` | string | Scene applied |
| `usage.inputTokens` | number | Input tokens |
| `usage.outputTokens` | number | Output tokens |
| `usage.totalTokens` | number | Total tokens |

```json
{ "text": "…", "scene": "…", "usage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0 } }
```

Responses never include a model identifier.

## Errors

- Missing or empty `prompt` → 400
- `audio` not a URL / base64 data URI → 400
- Unsupported `scene` → 400
- URL rejected by the platform's URL safety rules → 400
- Upstream transcription failure → 502; upstream timeout → 504

## Scenarios

- Transcribe voice notes / meeting recordings stored via the `oss` service
