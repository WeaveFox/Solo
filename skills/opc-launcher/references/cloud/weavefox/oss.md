# oss — object storage

Store, list, and delete files. All calls use `Authorization: Bearer <service key>`. Errors use the unified error shape (see [index.md](index.md)).

## Weaver SDK (Recommended)

Enable OSS for the app, then use `createOss()` from `@weavefox/weaver` inside the Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call OSS from the browser.

```js
import { createOss } from '@weavefox/weaver';

const oss = createOss();

const uploaded = await oss.upload(file); // Pass a filename as the second argument for a Blob.

const { files, total } = await oss.list({ limit: 20, offset: 0 });

await oss.remove(uploaded.id);
```

Failed HTTP requests throw `CloudError` with `status` and the platform `code` when present. Use the raw contract below if the SDK is unavailable.

## Upload a file

`POST /api/v1/cloud/oss/files`

Uploads a single file and returns the file object.

Parameters:

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `file` | form-data | file | Yes | The file content; the multipart field name is arbitrary |

Constraints:

- Single file **100 MB**; empty file rejected
- Extensions: images / audio / video / text & documents (txt md csv json xml pdf rtf) / Office & WPS / OpenDocument & iWork / archives (zip rar 7z) / design sources (psd ai eps fig sketch) / fonts (woff woff2 ttf otf); `html` / `js` are not accepted
- `svg` uploads are served with `Content-Disposition: attachment` — opening the URL downloads the file instead of rendering it (platform policy: svg can embed scripts). Reference svg via `<img>`, which is unaffected
- Image files that violate content policy are rejected with 403 `content_filtered` and are not stored

Response:

| Field | Type | Description |
|---|---|---|
| `id` | string | File ID (used by the delete endpoint) |
| `path` | string | Storage path |
| `url` | string | Public read URL |
| `size` | number | Size in bytes |
| `mime` | string \| null | MIME type |
| `name` | string \| null | Original file name |
| `createdAt` | string | Upload time (ISO 8601) |

## List files

`GET /api/v1/cloud/oss/files`

Lists files, newest first. An app-bound key sees only that app's files; a workspace key sees the whole workspace.

Parameters:

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | number | No | 1–100, default 20 |
| `offset` | query | number | No | Default 0 |

Response:

| Field | Type | Description |
|---|---|---|
| `files` | FileDTO[] | File list, each as the file object above |
| `total` | number | Total file count |
| `limit` | number | Echo of the requested limit |
| `offset` | number | Echo of the requested offset |

## Delete a file

`DELETE /api/v1/cloud/oss/files/{fileId}`

Deletes the file. Success returns **204 No Content** (no body); an unknown or malformed `fileId` → 404 / 400.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | string | Yes | File ID |

## Metering

Storage capacity counts against a monthly quota (workspace pool 1 GiB / app 200 MiB); deletes reduce it. Exceeded → 429 `insufficient_quota`.
