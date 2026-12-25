# Deploy: WeaveFox Pages

Publish frontend build artifacts as a publicly accessible app. Hosting, versioning and access control are managed by WeaveFox — no servers or domains to buy. This is the default deploy target paired with WeaveFox Cloud services ([index.md](index.md)).

## Choose the deployment path

Publish only when requested. Resolve the [binding](core/project-binding.md) and [authorized tools](index.md#cli-and-access) for the intended account and app. Use one publisher for a given artifact.

| Available capability | How to publish |
|---|---|
| Authorized host with `pages_publish` | Follow the host's Pages guidance. Pass the verified `publicId` and clean build directory according to its schema. The tool handles upload and version creation. Check the returned version and outcome before taking any further action. |
| Official CLI or connected MCP | Inspect actual tool schemas. When available, use `wf_list_apps`, `wf_list_versions`, `wf_get_upload_token`, `wf_pages_create_version` and `wf_deploy_version` for their respective operations. If binary upload is missing, use step ② with the returned upload token. Pass the resulting artifact URL to the version tool. |
| Direct OpenAPI | Follow the HTTP steps below against `https://www.weavefox.cn/api/open/v1`. Use management access except for the upload itself. Inspect both HTTP status and the response envelope. A nonzero `code` signals failure even on HTTP 2xx. |

Do not run the full HTTP workflow after a host tool or CI has already published. If any write returns an uncertain result, reconcile the existing app, deployment or version before retrying. On a blocking security finding, fix the cause and rebuild. Do not bypass a failed check.

## Resume before uploading

Reuse the bound app. If hosting is missing and the project already uses Agentbase, [recover the Pages binding](core/project-binding.md#recover-the-pages-binding). For a new project, check for an existing match before [creating an app](index.md#app-management). After a requested rename, persist the returned `publicId` for all subsequent operations.

Read the bound app and versions through the chosen tool or `GET /apps?publicId={publicId}` and `GET /apps/{publicId}/versions`. Follow pagination as needed. Check `isPublished` and compare the version marked `isCurrentRelease` with the intended version. If it is already live, go straight to [release verification](#release-verification).

### Identify the release across retries

- Before uploading the final artifact, save a unique release ID (UUID) with the target `publicId` and artifact SHA-256 outside the publish directory. For publishers that accept `changelog`, include a line `release-id: <uuid>` when creating the version. Reuse the ID only for retries of that same artifact and target. Save the returned version number.
- If version creation times out before the number is known, check every page of the target's versions for that exact line in `releaseNotes`. Reuse only a unique match. For publishers without a changelog field, use their documented release identifier and status lookup.
- If the lookup is incomplete or cannot identify exactly one version, stop automatic retries and deployment. Report the uncertainty. Never select the latest version by position, timestamp or a generic changelog. After a deploy timeout, check whether the saved version is current before retrying.

## Prepare the release

1. **Inspect dependencies.** Static-only sites can skip cloud provisioning. For apps with services, check current bindings and quotas. Enable only required missing services in the target app. Verify the [VibePay binding](vibe-pay.md#verify-the-binding) for paid flows. Keep an existing managed runtime when it provides the required calls. Give local-only `/api` routes a deployed equivalent.
2. **Deploy changed functions when needed.** Reuse the existing project and list functions first. With a host exposing `appbase`, inspect its function operations and follow its deploy/status contract. On OpenAPI use the [Agentbase project](agentbase/overview.md) and [function deployment](agentbase/functions.md) procedures. Save returned function IDs. Check the submitted deployment until active or failed, respecting rate limits and a bounded wait. An older live function can still answer while a new one builds. If the outcome remains unknown, report it and stop the dependent release.
3. **Verify through the actual client.** Use the intended guest or signed-in path and a read-only operation. For Appwrite, use `xpath` in the web SDK and `path` in management executions. Verify the expected response, including the real tier for payment flows, without creating an order. A successful management call alone does not verify client access.
4. **Build the frontend with the final IDs.** Repeat affected [local checks](core/verification-rules.md) after any binding change. Exclude backend source, credentials and merchant configuration links from the static artifact. Then publish through the selected path and perform [release verification](#release-verification).

## OpenAPI workflow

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
| `changelog` | body | string | Yes | Version changelog, 1–2000 chars including the [release ID](#identify-the-release-across-retries) |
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
| `page` | query | number | No | Start at 1 and increment while `data.hasMore` is true |
| `pageSize` | query | number | No | Default 20, maximum 100 |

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

Require explicit success from the deploy operation or a fresh status lookup. Confirm the intended version is current and the app is published. Make an anonymous HTTP GET to the production `shareUrl` without credentials or cookies. Check status, redirects and app-specific content. For client-rendered pages, inspect the rendered app in a signed-out browser. Verify assets and test each route according to its intended audience.

- **Public routes** must show the expected content and support public API calls without sign-in. An unexpected platform login, generic platform page or 404 blocks public verification.
- **Protected routes** should deny anonymous access or show the expected sign-in flow. Verify the protected page and its key API calls with an authorized account. A platform access prompt does not verify the app's own login flow. If no account is available, report the signed-in flow as unverified.

Report which flows passed and any remaining blocker. Preserve the intended access policy throughout verification.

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

The [official Pages GitHub Action](https://github.com/weavefox/pages) handles artifact upload, version creation and deployment. Verify the release separately.

Use the target [hosting binding](core/project-binding.md) in CI. If the deploy response contains `securityCheck`, review the issues. Only use `securityCheckId` for the same version when the platform permits confirmation and the user has accepted the specific findings.

## Preview & rollback

- Versions are permanent once created; `deploy` switches the live version = natural rollback (redeploy an existing version number)
- Live URL shape: `https://{publicId}.app.weavefox.cn`; preview URL shape: `https://{publicId}.preview.weavefox.cn`
