# oss — object storage

Store, list, and delete files. Data-plane calls (`/api/v1/cloud/oss/*`) use `Authorization: Bearer <service key>`; console calls (`/api/open/v1/cloud/oss/files`) use a management key with `mcp:apps:read`. Error shape: [index.md](index.md).

Split by intent, not by resource: the **data plane owns content writes** (upload, delete — the app manages its own files); the **management plane is read-only analysis** (list, for audit and usage reconciliation).

## Weaver SDK (Recommended)

Enable OSS for the app, then use `createOss()` from `@weavefox/weaver` inside the Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call OSS from the browser.

```js
import { createOss } from '@weavefox/weaver';

const oss = createOss();

const uploaded = await oss.upload(file); // Pass a filename as the second argument for a Blob.

const { files, total } = await oss.list({ limit: 20, offset: 0 });

await oss.remove(uploaded.id);
```

Failed HTTP requests throw `CloudError` with `status` and the platform `code` when present. Use the raw HTTP contract if the SDK is unavailable.

## Upload a file

`POST /api/v1/cloud/oss/files`

Uploads a single file and returns the file object (HTTP 200).

Parameters:

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `file` | form-data | file | Yes | The file content; the multipart field name is arbitrary |

Constraints:

- Single file **100 MB**; empty file rejected
- Extensions: images / audio / video / text & documents (txt md csv json xml pdf rtf) / Office & WPS / OpenDocument & iWork / archives (zip rar 7z) / design sources (psd ai eps fig sketch) / fonts (woff woff2 ttf otf); `html` / `js` are not accepted
- `svg` uploads are served with `Content-Disposition: attachment` — opening the URL downloads the file instead of rendering it (platform policy: svg can embed scripts). Reference svg via `<img>`, which is unaffected
- Image files that violate content policy are rejected with 403 `content_filtered` and are not stored; if the platform temporarily cannot process an image upload the request fails with 503 `service_unavailable` and the file is not stored
- Upstream storage failure → 502; upstream timeout → 504; the file is not stored

Response:

| Field | Type | Description |
|---|---|---|
| `id` | string | File ID (used by the delete endpoint) |
| `appPublicId` | string \| null | Owning app (public id); populated only in the console workspace-wide list, otherwise `null` |
| `path` | string | Storage path |
| `url` | string | Public read URL |
| `size` | number | Size in bytes |
| `mime` | string \| null | MIME type |
| `name` | string \| null | File name |
| `createdAt` | string | Upload time (ISO 8601) |

## List files

`GET /api/v1/cloud/oss/files`

Lists files, newest first. An app-bound key sees only that app's files; a workspace key sees only workspace-level uploads (uploads without an app — never an app's uploads).

Parameters:

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | number | No | 1–100, default 20 |
| `offset` | query | number | No | Default 0 |

Response:

| Field | Type | Description |
|---|---|---|
| `files` | File object[] | File list, each with the file object fields |
| `total` | number | Total file count |
| `limit` | number | Echo of the requested limit |
| `offset` | number | Echo of the requested offset |

## Delete a file

`DELETE /api/v1/cloud/oss/files/{fileId}`

Deletes the file. Success returns **204 No Content** (no body); an unknown or malformed `fileId` → 404 / 400.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `fileId` | path | string | Yes | File ID |

## Console: list files

`GET /api/open/v1/cloud/oss/files` (scope `mcp:apps:read`)

One endpoint, two depths — same convention as [quotas](index.md#query-quotas):

- **no `publicId`** → every file in your workspace, across apps plus workspace-key uploads
- **`?publicId={publicId}`** → only that app's files (read access required; unknown or inaccessible app → 404)

Response is identical to the data-plane list; in the workspace view `appPublicId` tells you which app a file belongs to (in the app view it is `null`). Disabling or suspending the service does not block console listing, so a suspended service can still be audited. Upload and delete are data-plane operations only.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | query | string | No | Omit = whole workspace; given = that app |
| `limit` | query | number | No | 1–100, default 20 |
| `offset` | query | number | No | Default 0 |
