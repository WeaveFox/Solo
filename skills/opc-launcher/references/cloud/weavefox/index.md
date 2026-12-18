# WeaveFox cloud services — common ground

WeaveFox first-party cloud services: unified key issuing, quotas / rate limiting, and metering. This directory documents the current state; per-service endpoint details live in the sibling `<slug>.md` files.

- API base: `https://www.weavefox.cn`
- Management-plane auth: `Authorization: Bearer <management key>` (per-key rate limit default 10/min + per-user 20/min)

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
| `dingtalk-notify` | DingTalk notifications (4 forms) | [dingtalk-notify.md](dingtalk-notify.md) | `/api/v1/cloud/dingtalk-notify/*` |
| `agentbase` | BaaS database + cloud functions | [agentbase/](agentbase/overview.md) | management plane `/api/open/v1/cloud/apps/{publicId}/agentbase` |
| `tracker` | User behavior tracking | [tracker.md](tracker.md) | — |
| `vibe-pay` / `alipay-aipay` / `alipay-open-id` | Registered; no data-plane endpoints documented yet | — | — |

## agentbase workflow

Two planes: the **management API** (management key) provisions and evolves structure during development; the **app runtime** is the frontend SDK against the project `endpoint` plus cloud functions — generated app code never calls the management API.

Service-specific orchestration for the BaaS ([agentbase/](agentbase/overview.md)):

1. Enable `agentbase` → `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` (provisioning; other agentbase calls return 403 before the service is enabled and 409 before the project is provisioned)
2. Decide whether the product needs accounts — yes → follow [agentbase/auth.md](agentbase/auth.md) (WeaveFox OAuth2 is the default-recommended login; create the `roles` table when using `label:` roles)
3. Design and create business tables with permissions — [agentbase/tables.md](agentbase/tables.md)
4. Frontend reads/writes data via the web SDK directly — [agentbase/client-sdk.md](agentbase/client-sdk.md); only privileged logic goes into cloud functions — [agentbase/functions.md](agentbase/functions.md)

Iteration rules:

- **Add columns only** (must be optional) — no rename, no delete, no migration; replace a table by creating a new one
- **Permissions** change via `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions`; existing `label:` roles live in the `roles` table — check them before changing role keys
- **Indexes**: delete then recreate with the same key (no in-place edit)
- **Data verification** goes through the read-only rows endpoint — never write data through the management API
- **After management-plane smoke tests, run a frontend canary before shipping** — the management execution param (`path`) and the web SDK param (`xpath`) are different names for the same thing; a smoke-green function can still fail on every call from the frontend (see [agentbase/functions.md](agentbase/functions.md))

Ground rules:

- These docs are the source of truth for platform capabilities and endpoints — do not assume undocumented capabilities
- When auth is enabled, re-check every table's permissions before shipping — mis-granted permissions leak data
- Secret values never transit the API: reference secrets by name (`secretVarNames`) and confirm the exact name with the user first

## Prerequisites

1. The app must be a **WeaveFox Pages app** — other app shapes are rejected with 403 when enabling cloud services
2. Hold a **management key** for an account with access to the app (owner, or collaborator with the required read/write access) — create it at the open-platform page `https://www.weavefox.cn/open` → **API Keys** (`/vault/open/api-keys`); the key (form `sk-wf-mcp-v1-…`) is shown only at creation, so save the plaintext then

## Enable / disable a service

`PATCH /api/open/v1/cloud/apps/{publicId}/services/{slug}`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `slug` | path | string | Yes | Service slug (see the service index) |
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

Both directions are idempotent. Enabling makes the service callable by the app; disabling makes data-plane calls fail with 403 until re-enabled. No key material is returned by these endpoints. Inside agentbase cloud functions the app's service key is injected as `WEAVEFOX_API_KEY`, see [agentbase/functions.md](agentbase/functions.md).

## Read service status

`GET /api/open/v1/cloud/apps/{publicId}/services`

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

The management plane is **configuration governance + read-only analysis**: it enables/disables services and reads logs, quotas, and resource inventory. Content writes stay on the data plane, where the app holds the service key.

| Service | Endpoint | Scope | Purpose |
|---|---|---|---|
| oss | `GET /api/open/v1/cloud/oss/files?publicId=` | `mcp:apps:read` | File inventory — omit `publicId` for the whole workspace |

Per-service detail in [oss.md](oss.md).

## Call logs

`GET /api/open/v1/cloud/logs` — data-plane call logs across services (llm / oss / mail / ...): each call's status code, duration and trace id.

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

Note: the original apps-plane endpoints (`/api/open/v1` apps / versions / messages) keep the `{ "code", "data" }` envelope — e.g. the Pages deploy flow in [deploy/weavefox-pages.md](../../deploy/weavefox-pages.md).

## Error codes

| Code | Meaning | Action |
|---|---|---|
| 401 | key invalid/expired | Check the Bearer credential |
| 403 | Missing scope (service not enabled or disabled) / not a Pages app / app dormant / content blocked (`content_filtered`) / temporarily disabled by the platform or model pool disabled (`service_disabled`, llm & images only) / read-only access on a management-plane write | Call enable; check app status; change the content; request write access |
| 404 | Resource not found (e.g. wrong file/function id) or app not found/inaccessible (management plane) | List first, then retry |
| 409 | agentbase project not provisioned | `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` first |
| 429 | Rate limited (`rate_limit_error`) or quota exhausted (`insufficient_quota`) | Back off and retry; for quota exhaustion delete resources and retry |
| 400 | Param validation failed / upstream business failure (invalid AMap coordinates etc.) / retired mail params / URL rejected by safety rules | Fix per the message |
| 413 | Upload too large (oss 100MB) | Compress or split |
| 503 | Service or dependency temporarily unavailable | Retry |
| 504 | Upstream timeout (llm 240s) | Retry |
| 500 | Internal error / upstream failure passthrough (mail SMTP, dingtalk errcode≠0) | Fix per the message or retry |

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

The `@weavefox/cli` (wf CLI) provides an MCP channel for app management and Pages deployment (a tool-based flow). This directory treats the HTTP open API as the single source of truth; CLI/MCP are convenience wrappers — when semantics differ, the HTTP endpoints win.
