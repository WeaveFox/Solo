# WeaveFox Cloud — default stack overview

WeaveFox Cloud is the default backend for this skill: unified key issuing, quotas / rate limiting, metering, BaaS (agentbase), and one-click Pages hosting. Combine it with [deploy.md](deploy.md) as the default full-stack loop.

- API base: `https://www.weavefox.cn`
- Management-plane auth: `Authorization: Bearer <management key>` (per-key rate limit default 10/min + per-user 20/min)
- Default pairing: frontend on WeaveFox Pages ([deploy.md](deploy.md)) + backend on WeaveFox Cloud services
- Per-service endpoint details live in the sibling `<slug>.md` files

## Default stack composition

1. **WeaveFox Pages app hosting & publish**: create a Pages app (`POST /api/open/v1/apps`), set its name, description, and SEO-friendly subdomain (`newPublicId`) via `PATCH /api/open/v1/apps/{publicId}` (App management), then upload and deploy the frontend artifact — [deploy.md](deploy.md)
2. **WeaveFox Cloud services on demand**: enable only the services the product needs (`agentbase` for database/auth/functions, plus `llm`, `oss`, `moderation`, `ocr`, `audio`, `images`, `amap`, `mail`, `dingtalk-notify`, `vibe-pay`) through the enable/disable endpoint
3. **Using enabled services**: call enabled services from agentbase cloud functions — the platform injects the app's service key as `WEAVEFOX_API_KEY` (the SDK reads it automatically; raw HTTP uses it as a Bearer token); static Pages output holds no keys. `tracker` is the exception: it runs in the browser with the injected `window.WFTK`. When `agentbase` is enabled, read [agentbase/overview.md](agentbase/overview.md) for data and auth setup
4. **Management plane**: use the management key only during development to create/configure apps, enable services, provision structure, and read quotas/logs — never ship it in frontend code

## App management

All app endpoints live under `https://www.weavefox.cn/api/open/v1` and require the management key (Bearer). They use the apps-plane `{ code, data }` envelope.

### Create an app

`POST /apps` (scope `mcp:apps:write`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | Yes | App name, 1–100 chars |
| `description` | body | string | No | App description, max 500 chars |
| `agentType` | body | string | Yes | Must be `external` (WeaveFox Pages hosting) |

Response `{ "code": 0, "data": { ... } }` — key fields of the app object:

| Field | Type | Description |
|---|---|---|
| `publicId` | string | App ID and subdomain prefix (used by all subsequent app/cloud endpoints) |
| `name` / `description` | string | App metadata |
| `shareUrl` | string | Public URL, e.g. `https://{publicId}.app.weavefox.cn` |
| `previewUrl` | string | Preview URL, e.g. `https://{publicId}.preview.weavefox.cn` |
| `isPublished` | number | `1` after a version has been deployed, otherwise `0` |

### List apps

`GET /apps` (scope `mcp:apps:read`)

Query params: `page`, `pageSize` (max 100), `keyword` (fuzzy match on name/description), `agentType`, `publicId` (exact match). Response `{ "code": 0, "data": { "list": [...], "total", "page", "pageSize" } }` (each list item has the same app object fields).

### Update app info

`PATCH /apps/{publicId}` (scope `mcp:apps:write`)

At least one body field is required. All fields are optional:

| Parameter | Location | Type | Description |
|---|---|---|---|
| `publicId` | path | string | Current app ID |
| `name` | body | string | New name, 1–100 chars; must not contain URLs |
| `description` | body | string | New description, max 500 chars; must not contain URLs |
| `newPublicId` | body | string | New custom subdomain, 6–36 chars, letters/numbers/hyphens only; lowercased automatically; must be unique |
| `tag` | body | number | App tag, 0–21 |
| `isPublic` | body | number | `0` = private, `1` = public |
| `isVisible` | body | number | `0` = hidden from public list, `1` = visible |
| `customThumbnailUrl` | body | string \| null | Cover image URL; `null` resets to default |
| `faviconUrl` | body | string \| null | Site favicon URL (in-site upload URL only); `null` clears |

Response `{ "code": 0, "message": "Updated successfully", "data": { ... } }` (updated app object).

SEO-friendly setup: set `name`, `description`, and `newPublicId` before sharing the app URL. Changing `newPublicId` updates the subdomain and therefore `shareUrl` / `previewUrl` (e.g. `my-tool` → `https://my-tool.app.weavefox.cn`). A successful change also makes the new value the app's `publicId`: use the `publicId` returned by the PATCH response for every subsequent `/apps/{publicId}/...` or `/cloud/apps/{publicId}/...` call. Changing metadata on an already public published app can trigger a content review before the change goes live.

## Service index

| Slug | Capability | Reference | Data-plane path |
|---|---|---|---|
| `llm` | OpenAI-compatible chat (incl. SSE streaming) | [llm.md](llm.md) | `/api/v1/cloud/llm/chat/completions` |
| `oss` | Object storage | [oss.md](oss.md) | `/api/v1/cloud/oss/files` |
| `moderation` | Content moderation | [moderation.md](moderation.md) | `/api/v1/cloud/moderations` |
| `ocr` | OCR image recognition | [ocr.md](ocr.md) | `/api/v1/cloud/ocr/recognitions` |
| `audio` | Audio transcription | [audio.md](audio.md) | `/api/v1/cloud/audio/transcriptions` |
| `images` | Image generation/editing | [images.md](images.md) | `/api/v1/cloud/images/generations` `/edits` |
| `mail` | Email (unified template) | [mail.md](mail.md) | `/api/v1/cloud/mail/messages` |
| `amap` | 高德地图服务 (AMap): geocoding / POI / routes / weather | [amap.md](amap.md) | `/api/v1/cloud/amap/*` |
| `dingtalk-notify` | DingTalk notifications (3 forms) | [dingtalk-notify.md](dingtalk-notify.md) | `/api/v1/cloud/dingtalk-notify/*` |
| `vibe-pay` | Alipay product payments (Vibe Pay): purchase orders, order confirmation, quota consumption (product inventory is a console call with the management key — see [vibe-pay.md](vibe-pay.md#console-list-products)) | [vibe-pay.md](vibe-pay.md) | `/api/v1/cloud/vibe-pay/*` |
| `agentbase` | BaaS database + cloud functions | [agentbase/](agentbase/overview.md) | management plane `/api/open/v1/cloud/apps/{publicId}/agentbase` |
| `tracker` | User behavior tracking | [tracker.md](tracker.md) | — |
| `alipay-aipay` / `alipay-open-id` | Registered; no data-plane endpoints documented yet | — | — |

## agentbase workflow

Two planes: the **management API** (management key) provisions and evolves structure during development; the **app runtime** is the frontend SDK against the project `endpoint` plus cloud functions — generated app code never calls the management API.

Service-specific orchestration for the BaaS ([agentbase/](agentbase/overview.md)):

1. Enable `agentbase` → `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` (provisioning; other agentbase calls return 403 before the service is enabled and 409 before the project is provisioned)
2. Decide whether the product needs accounts — yes → read [agentbase/auth.md](agentbase/auth.md) (WeaveFox OAuth2 is the default-recommended login; create the `roles` table when using `label:` roles)
3. Design and create business tables with permissions — [agentbase/tables.md](agentbase/tables.md)
4. Frontend reads/writes data via the web SDK directly — [agentbase/client-sdk.md](agentbase/client-sdk.md); only privileged logic goes into cloud functions — [agentbase/functions.md](agentbase/functions.md)

Iteration rules:

- **Add columns only** (must be optional) — no rename, no delete, no migration; replace a table by creating a new one
- **Permissions** change via `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions`; existing `label:` roles live in the `roles` table — check them before changing role keys
- **Indexes**: delete then recreate with the same key (no in-place edit)
- **Data verification** goes through the read-only rows endpoint — never write data through the management API
- **After management-plane smoke tests, run a frontend canary before shipping** — the management execution param (`path`) and the web SDK param (`xpath`) are different names for the same thing; a smoke-green function can still fail on every call from the frontend ([agentbase/functions.md](agentbase/functions.md))

Ground rules:

- These docs are the source of truth for platform capabilities and endpoints — do not assume undocumented capabilities
- When auth is enabled, re-check every table's permissions before shipping — mis-granted permissions leak data
- Secret values never transit the API: reference secrets by name (`secretVarNames`) and confirm the exact name with the user first

## CLI and access

Prefer existing authorized CLI or MCP connections. With `wf` (@weavefox/cli), inspect `wf tools --json` and use `wf call <toolName> --args '<json>' --json` for advertised tools and schemas. `wfs` (WeaveFox Studio) is a separate CLI. Use the documented Open API from a script for gaps. Browser login alone does not authenticate an API client.

| Operation | Preferred path |
|---|---|
| App lookup, quotas and enabled services | Management endpoints in this file |
| Products, status and price tiers | [VibePay inventory](vibe-pay.md#support-product-discovery) with a management key |
| Create or update Pages app, enable services, provision Agentbase, deploy/test functions | [App management](#app-management), [Agentbase](agentbase/overview.md), [functions](agentbase/functions.md) |
| Build, scan, package, upload, create version, deploy, probe URL | [Pages workflow](deploy.md) |
| Product creation, Alipay setup, standalone key issuance, app secrets | Use the relevant console when no documented authorized tool covers the step. Do not infer endpoints from private browser traffic. |

Run the bundled read-only checks from the app directory with Node 22. Set `SKILL_DIR` to the actual skill directory. Use `--config path/to/launch.config.json` for a subproject.

```sh
node "$SKILL_DIR/scripts/preflight.mjs" check
node "$SKILL_DIR/scripts/preflight.mjs" products --name "商品全名"
node "$SKILL_DIR/scripts/preflight.mjs" status
node "$SKILL_DIR/scripts/preflight.mjs" live --expect "本应用独有的 HTML 标题"
```

`check` reports configuration presence only. `products` without a name lists inventory. With an exact name it evaluates one-time support candidates. Confirm the intended product and tier before binding. `status` compares app publication state with the current version on the returned page. Compare it to the intended version. If `hasMore` is true, the current version may be on another page. `live` checks anonymous HTML. Verify key interactions separately. Exit 1 indicates an unresolved check (inspect the JSON status), exit 2 a configuration or request error.

## Prerequisites

1. The app must be a **WeaveFox Pages app** — create one via [App management](#app-management); other app shapes are rejected with 403 when enabling cloud services
2. Use an authorized management credential for the intended account and workspace. The helper reads `WEAVEFOX_MANAGEMENT_KEY` or `WEAVEFOX_MANAGEMENT_KEY_FILE` (a private file outside the repo, mode 600 on POSIX). If unavailable, point the user to [API Keys](https://www.weavefox.cn/vault/open/api-keys) to configure access locally. Keep secrets out of chat, arguments, logs, browser bundles and source control. The platform-injected service key `WEAVEFOX_API_KEY` cannot manage apps or discover inventory.
3. Respect the approved purpose and lifetime. A temporary key authorized for inventory alone does not authorize deployment. For a temporary key covering an entire launch, reuse it through the agreed steps and disable it when done or handing off, including after failures. Remove its temporary file and verify cleanup. Leave pre-existing credentials untouched. After a timeout, reconcile the named resource before retrying a create action.

## Enable / disable a service

`PATCH /api/open/v1/cloud/apps/{publicId}/services/{slug}` (scope `mcp:apps:write`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `slug` | path | string | Yes | Service slug from the service index |
| `enabled` | body | boolean | Yes | `true` = enable (idempotent), `false` = disable |

Response (same shape for both directions):

```json
{ "slug": "llm", "state": "enabled", "quota": { "unit": "tokens", "metering": "counter", "quotas": { "tokens": { "workspace": 2000000, "app": 500000 } }, "usage": { "tokens": { "workspace": 4706, "app": 1200 } }, "usageWindow": { "start": "2026-12-01T00:00:00.000Z", "end": "2027-01-01T00:00:00.000Z" }, "qps": 20, "qpm": 60 } }
```

| Field | Type | Description |
|---|---|---|
| `slug` | string | Service slug |
| `state` | string | `enabled` or `disabled` — the state after this call |
| `quota` | object | Current quota and usage for this service — same shape as one service entry in [Query quotas](#query-quotas) |

Both directions are idempotent. Enabling makes the service callable by the app; disabling makes data-plane calls fail with 403 until re-enabled. No key material is returned by these endpoints. Inside agentbase cloud functions the app's service key is injected as `WEAVEFOX_API_KEY`, [agentbase/functions.md](agentbase/functions.md).

## Read service status

`GET /api/open/v1/cloud/apps/{publicId}/services` (scope `mcp:apps:read`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |

Response — one entry per service ever enabled for this app:

```json
{ "services": [ { "slug": "llm", "state": "enabled" }, { "slug": "oss", "state": "disabled" } ] }
```

| `state` | Meaning |
|---|---|
| `enabled` | Callable |
| `disabled` | You turned it off via the disable endpoint (`enabled: false`) |
| `suspended` | Suspended by the platform (cost breaker / abuse); every data-plane call returns 403 regardless of `enabled` |

Connection details are not returned here — use each service's own endpoint (agentbase: `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`). List entries contain only `slug` and `state` (no quota). Services never enabled are absent from the list.

## Console resource management

The management plane is **configuration governance + read-only analysis**: it enables/disables services and reads logs, quotas, and resource inventory. Content writes stay on the data plane, where the app's cloud functions hold the service key.

| Service | Endpoint | Scope | Purpose |
|---|---|---|---|
| oss | `GET /api/open/v1/cloud/oss/files?publicId=` | `mcp:apps:read` | File inventory — omit `publicId` for the whole workspace |
| vibe-pay | `GET /api/open/v1/cloud/vibe-pay/products?publicId=` | `mcp:apps:read` | Product inventory — omit `publicId` for the workspace + personal products; given = that app's sellable products (app owner only) |

Per-service detail in [oss.md](oss.md) and [vibe-pay.md](vibe-pay.md#console-list-products).

## Call logs

`GET /api/open/v1/cloud/logs` (scope `mcp:apps:read`) — data-plane call logs across services (llm / oss / mail / ...): each call's status code, duration and trace id.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | query | string | No | Omit = apps you own; given = that app (read access required) |
| `service` | query | string | No | Filter by service (e.g. `llm`) |
| `success` | query | string | No | `true` = 2xx calls, `false` = non-2xx |
| `requestId` | query | string | No | Exact trace id — data-plane responses carry an `X-Trace-Id` header, and the same value is the logs' `requestId`, so a failed call can be located from the error response |
| `limit` | query | number | No | 1–20, default 10 |
| `offset` | query | number | No | Default 0 |

Parameters AND-combine. Response: `{ total, logs: [{ service, action, statusCode, success, durationMs, requestId, createdAt }] }`, newest first. `success` = 2xx status code; `requestId` is the trace id.

## Data-plane calls

```http
POST {base}/api/v1/cloud/{...}
Authorization: Bearer <service key>
Content-Type: application/json
```

- Data visibility follows the key: an app-bound key sees only that app's data (e.g. oss lists only its app's files; mail requires an app-bound key); a workspace key is shared across apps
- Each service action requires its matching permission; enabling a service covers all actions of that service
- Calls are rate limited per key and per subject; exceeding a limit returns 429
- Response header `X-Trace-Id` correlates with the request in usage records
- Responses never include a model identifier

## Response shapes

| Shape | Services | Success | Failure |
|---|---|---|---|
| REST | everything except llm (data plane + management plane) | Resource returned **bare** (2xx); success is expressed by the HTTP status | `{ "error": { "type", "code"?, "message", "param"? } }` (`type` is an error category such as `invalid_request_error` / `authentication_error` / `permission_error` / `not_found_error` / `rate_limit_error` / `insufficient_quota` / `server_error`; service-specific types such as `content_filtered` may also appear) |
| OpenAI-compatible | llm | chat.completion structure / SSE chunks | `{ "error": { message, type, code } }`; mid-stream errors are SSE data frames + `[DONE]` |

Note: the apps-plane endpoints (`/api/open/v1` apps / versions / messages) keep the `{ "code", "data" }` envelope — e.g. the Pages deploy flow in [deploy.md](deploy.md).

## Error codes

| Code | Meaning | Action |
|---|---|---|
| 401 | key invalid/expired | Check the Bearer credential |
| 403 | Missing scope (service not enabled or disabled) / not a Pages app / app dormant / content blocked (`content_filtered`) / temporarily disabled by the platform (`service_disabled`) / read-only access on a management-plane write | Call enable; check app status; change the content; request write access |
| 404 | Resource not found (e.g. wrong file/function id) or app not found/inaccessible (management plane) | List first, then retry |
| 409 | agentbase project not provisioned, or an idempotency key reused with different parameters (vibe-pay) | `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` first; for vibe-pay reuse the original parameters or generate a new `outRequestNo` |
| 429 | Rate limited (`rate_limit_error`) or quota exhausted (`insufficient_quota`) | Back off and retry; for quota exhaustion delete resources and retry |
| 400 | Param validation failed / upstream business failure (invalid AMap coordinates etc.) / unsupported mail params / URL rejected by safety rules | Fix per the message |
| 413 | Upload too large (oss 100MB) | Compress or split |
| 503 | Service or dependency temporarily unavailable | Retry |
| 504 | Upstream timeout (LLM 240s, AMap 15s, DingTalk 10s, etc.) | Retry |
| 502 | Upstream service failed or returned an invalid response (AMap, DingTalk, mail SMTP, LLM, OCR/audio/images, OSS upload, Vibe Pay) | Retry or fix per the message |
| 500 | Internal error | Retry or report |

## Query quotas

One endpoint, two depths — never hardcode quota values in your app.

`GET /api/open/v1/cloud/quotas` (scope `mcp:apps:read`):

- **no `publicId`** → **workspace view**: the workspace-level value of each dimension, with workspace-level usage
- **`?publicId={publicId}`** → **effective** values for that app: read access checked; each quota field returns both layers — `workspace` (the workspace-level value) and `app` (the app-level value; `null` when the dimension has no app-level meaning)

Response shape:

```json
{
  "asOf": "2026-12-16T08:45:59.857Z",
  "services": {
    "llm": {
      "unit": "tokens",
      "metering": "counter",
      "quotas": { "tokens": { "workspace": 2000000, "app": 500000 } },
      "usage": { "tokens": { "workspace": 4706, "app": 1200 } },
      "usageWindow": { "start": "2026-12-01T00:00:00.000Z", "end": "2027-01-01T00:00:00.000Z" },
      "qps": 20,
      "qpm": 60
    }
  }
}
```

- A quota value of `0` = unlimited on that dimension
- `usage` uses the same keys as `quotas`, and is present on both depths: the workspace view reports the workspace pool, the app view reports the pool and the app's share
- `asOf` = the moment the numbers were read. `usageWindow` = the period the number covers (UTC calendar month); it is absent when usage is a standing amount (e.g. oss storage bytes) or a resource count (agentbase)
- There is no history endpoint: each call answers "how much right now", not a trend. For per-call detail use [Call logs](#call-logs)
- `app: null` in `quotas` = no app-level value; in `usage`, `app` may be omitted where the dimension has no app-level meaning (e.g. agentbase `projects`)
- `agentbase` omits `qps`/`qpm`; `dingtalk-notify` returns `qps: 0` = no per-second limit
- `agentbase` usage is resource counts, not metering: `projects` = projects in the workspace, `functions` = functions in that app's project (`functions` is omitted in the workspace view and while the project is not provisioned)

## Relationship with MCP

The `@weavefox/cli` (wf CLI) provides an MCP channel for app management and Pages deployment (a tool-based flow). The HTTP open API is the single source of truth; CLI/MCP are convenience wrappers — when semantics differ, the HTTP endpoints win.
