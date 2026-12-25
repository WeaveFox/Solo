# Deploy: WeaveFox Pages

Publish frontend build artifacts as a publicly accessible app. Hosting, versioning and access control are managed by WeaveFox — no servers or domains to buy. This is the default deploy target paired with WeaveFox Cloud services ([index.md](index.md)).

- Base URL: `https://www.weavefox.cn/api/open/v1`
- Auth: [management access](index.md#cli-and-access) for provisioning and publishing. The upload step uses a short-lived token.
- Prerequisite: a Pages app; create and configure it via the App management section in [index.md](index.md#app-management) (or the MCP tool `create_app` / platform). If you change `newPublicId`, the returned `publicId` replaces the old one — use it for all subsequent version and deploy calls. The app's `publicId` is read from `launch.config.json` ([project-binding.md](core/project-binding.md)).
- Inspect both HTTP status and the response envelope. A nonzero `code` signals failure even on HTTP 2xx. Preserve `message` and `data.securityCheck` without logging secrets.

## Resume before uploading

Use the [official CLI or OpenAPI](index.md#cli-and-access) to read the bound app and its versions (`GET /apps?publicId={publicId}` and `GET /apps/{publicId}/versions`). Check `isPublished` and compare the version marked `isCurrentRelease` with the intended version. Follow pagination when needed. After a timeout, reuse an existing version if its artifact matches. When no hosting is bound, look up existing apps by name and resolve ambiguous matches with the owner. Preserve payment settings and function IDs when adding hosting.

For Pages with payments, provision Agentbase and VibePay for the target app, deploy the payment function and check the live tier with the guest web SDK before publishing. Keep local server code and keys outside the static archive. Local `/api` routes need an online equivalent.

## Workflow

### ① Get an upload token

`POST /apps/{publicId}/upload-token`

Returns a short-lived one-time upload token.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |

Response:

| Field | Type | Description |
|---|---|---|
| `data.token` | string | One-time token, valid 10 minutes; used as the Bearer of ② |

### ② Upload the artifact

`POST /apps/{publicId}/upload-artifact-zip`

**Bearer: the token from ① — not the management key.**

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `file` | form-data | file | Yes | A zip archive or a single HTML file, **5 MB max** |

Response:

| Field | Type | Description |
|---|---|---|
| `data.artifactZipUrl` | string | In-site URL of the uploaded artifact — the only form accepted by ③ |

### ③ Create a version

`POST /apps/{publicId}/versions`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `artifactZipUrl` | body | string | Yes | The in-site URL from ② — any external URL is rejected with 400 |
| `changelog` | body | string | Yes | Version changelog, 1–2000 chars |
| `previewImg` | body | string | No | Preview screenshot URL |

Response:

| Field | Type | Description |
|---|---|---|
| `data.version` | string | New version number, e.g. `v1` |
| `data.fileCount` | number | Artifact file count |
| `data.totalSize` | number | Artifact total size (bytes) |

### ④ Verify versions

`GET /apps/{publicId}/versions`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |

Response:

| Field | Type | Description |
|---|---|---|
| `data.versions` | Version object[] | Version list (version / releaseNotes / releasedAt / isCurrentRelease …) |
| `data.hasMore` | boolean | Whether there is a next page |
| `data.total` | number | Total count |

### ⑤ Deploy

`POST /apps/{publicId}/versions/{version}/deploy`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `version` | path | string | Yes | Version number, e.g. `v1` |
| `securityCheckId` | body | string | No | Only needed when re-deploying after confirming security risks |

Response:

| Field | Type | Description |
|---|---|---|
| `data.success` | boolean | Deploy result |
| `data.securityCheck` | object | Optional — returned when the security scan finds risks |
| `data.securityCheck.id` | string | Scan ID; pass it as `securityCheckId` to redeploy after confirming the risks |
| `data.securityCheck.issues[].severity` | string | `low` / `medium` / `high` |
| `data.securityCheck.issues[].title` | string | Risk title |
| `data.securityCheck.issues[].description` | string | Risk description |
| `data.securityCheck.issues[].recommendation` | string | Fix suggestion |
| `data.securityCheck.issues[].resource` | object | Affected resource location (filePath, lineNumber …) |

## Release verification

Require an explicit success result and confirm the intended version is current. Make an anonymous HTTP GET to the production `shareUrl` without credentials or cookies. Check the response status, redirect destination and app-specific content. For client-rendered pages, verify the rendered app in a signed-out browser. Verify assets, a primary route and public API flows. If visitors see sign-in, a generic platform page or a 404, report the blocker and next action.

## Artifact requirements

- A zip archive (standard static-site output) or a **single HTML file**, **5MB max** (uncompressed total ≤ 15MB)
- Artifacts must be **build output** (e.g. Vite / Next static export `dist/`); do not include source code or node_modules

## Asset paths

Artifacts are hosted under a sub-path of the storage bucket. Absolute asset references in `index.html` (e.g. `/assets/index.js`) resolve to the bucket root instead of the sub-path and return 404. Configure **relative paths** at build time:

- Vite: `vite.config.ts` → `base: './'`
- Next.js (static export): `next.config.js` → `assetPrefix: './'`
- webpack: `output.publicPath: './'`
- Nuxt: `nuxt.config.ts` → `app.baseURL: './'`

This turns `/assets/...` into `./assets/...` so assets load correctly under any sub-path.

## CI/CD

GitHub Action: `weavefox/pages` (repo `https://github.com/weavefox/pages`) — runs the same five steps on build output, suited to continuous deployment.

Read the hosting binding from `launch.config.json` ([project-binding.md](core/project-binding.md)): use the `hostings[]` entry's `provider` and `config` values (`publicId`, etc.) when calling the deploy API or CLI. The agent chooses the execution method and how values are passed (direct HTTP calls, provider CLI, or a project-local script). If the deploy response contains `securityCheck`, review the issues and redeploy with `securityCheckId`.

## Preview & rollback

- Versions are permanent once created; `deploy` switches the live version = natural rollback (redeploy an existing version number)
- Live URL shape: `https://{publicId}.app.weavefox.cn`; preview URL shape: `https://{publicId}.preview.weavefox.cn`

## Combination with service plans

- This deploy target pairs with WeaveFox Cloud services ([index.md](index.md))
- Configure the Pages app and enable required services. Deploy and verify cloud functions using the injected `WEAVEFOX_API_KEY` before shipping the frontend that calls them.
