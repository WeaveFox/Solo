# WeaveFox cloud services — common ground

WeaveFox first-party cloud services: unified key issuing, quotas / rate limiting, and metering. This directory documents the current state; per-service endpoint details live in the sibling `<slug>.md` files.

- API base: `https://www.weavefox.cn`
- Management plane base: `{base}/api/open/v1`; data plane base: `{base}/api/v1/cloud`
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
| `tracking` | User behavior tracking | [tracking.md](tracking.md) | — |
| `vibe-pay` / `alipay-aipay` / `alipay-open-id` | Registered, data-plane endpoints not migrated yet | — | — |

## agentbase workflow

Two planes: the **management API** (management key) provisions and evolves structure during development; the **app runtime** is the frontend SDK against the project `endpoint` plus cloud functions — generated app code never calls the management API.

Service-specific orchestration for the BaaS ([agentbase/](agentbase/overview.md)):

1. Enable `agentbase` → `PUT /cloud/apps/{publicId}/agentbase/project` (provisioning; all other agentbase calls 409 before this)
2. Decide whether the product needs accounts — yes → follow [agentbase/auth.md](agentbase/auth.md) (WeaveFox OAuth2 is the default-recommended login; create the `roles` table when using `label:` roles)
3. Design and create business tables with permissions — [agentbase/tables.md](agentbase/tables.md)
4. Frontend reads/writes data via the web SDK directly — [agentbase/client-sdk.md](agentbase/client-sdk.md); only privileged logic goes into cloud functions — [agentbase/functions.md](agentbase/functions.md)

Iteration rules:

- **Add columns only** (must be optional) — no rename, no delete, no migration; replace a table by creating a new one
- **Permissions** change via `PUT /database/tables/{tableId}/permissions`; existing `label:` roles live in the `roles` table — check them before changing role keys
- **Indexes**: delete then recreate with the same key (no in-place edit)
- **Data verification** goes through the read-only rows endpoint — never write data through the management API
- **After management-plane smoke tests, run a frontend canary before shipping** — the management execution param (`path`) and the web SDK param (`xpath`) are different names for the same thing; a smoke-green function can still fail on every call from the frontend (see [agentbase/functions.md](agentbase/functions.md))

Ground rules:

- These docs are the source of truth for platform capabilities and endpoints — do not assume undocumented capabilities
- When auth is enabled, re-check every table's permissions before shipping — mis-granted permissions leak data
- Secret values never transit the API: reference secrets by name (`secretVarNames`) and confirm the exact name with the user first

## Prerequisites

1. The app must be a **WeaveFox Pages app** — other app shapes are rejected with 403 when enabling cloud services
2. Hold the app owner's **management key** (open-API credential; same source as MCP/OpenAPI channels) — create it at the open-platform page `https://www.weavefox.cn/open` → **API Keys** (`/vault/open/api-keys`); the key (form `sk-wf-mcp-v1-…`) is stored server-side as a hash only, so save the plaintext when it is shown at creation

## Enable / disable a service

`PATCH /cloud/apps/{publicId}/services/{slug}`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |
| `slug` | path | string | Yes | Service slug (see the service index) |
| `enabled` | body | boolean | Yes | `true` = enable (idempotent), `false` = disable |

Response (`enabled: true`):

| Field | Type | Description |
|---|---|---|
| `service` | string | Service slug |
| `key.id` | string | Service key ID |
| `key.keyPrefix` / `key.keySuffix` | string | Masked key fragments |
| `key.name` | string | Key name |
| `key.scopes` | string[] | Key scopes (`cloud:{slug}:*`) |
| `key.status` | string | `active` |
| `key.createdAt` | string | Creation time |

The key plaintext is **never returned by any API** — the only delivery path is platform injection into agentbase cloud function secrets (`WEAVEFOX_API_KEY`), see [agentbase/functions.md](agentbase/functions.md).

Response (`enabled: false`) — bare `true`. Disabling revokes the service scope from the key (the key is kept); re-enabling restores it idempotently, so data-plane calls stop with 403 missing-scope.

## Read service status

`GET /cloud/apps/{publicId}/services`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | path | string | Yes | App ID |

Response: per-service enable state + current service key (masked) + `publicConfig` projection (e.g. agentbase's `endpoint` / `projectId` / `databaseId`).

## Data-plane calls

```http
POST {base}/api/v1/cloud/{...}
Authorization: Bearer <service key>
Content-Type: application/json
```

- The key's binding shape determines data visibility: app key (bound to an app — e.g. oss sees only that app's files, mail requires a source app); workspace key (bound to a workspace, shared across apps)
- Scope granularity is `cloud:{slug}:{action}`; enablement issues `cloud:{slug}:*` (covers all actions of that service)
- Calls are rate limited per key and per subject; when limited, 429 carries `Retry-After`
- Failed calls are not charged (only successful calls consume quota)
- Response header `X-Trace-Id` correlates with the request in usage records
- Responses never include a model identifier

## Response shapes

| Shape | Services | Success | Failure |
|---|---|---|---|
| REST | everything except llm (data plane + management plane) | Resource returned **bare** (2xx); success is expressed by the HTTP status | `{ "error": { "type", "code"?, "message", "param"? } }` (`type`: invalid_request_error / authentication_error / permission_error / not_found_error / rate_limit_error / insufficient_quota / server_error) |
| OpenAI-compatible | llm | chat.completion structure / SSE chunks | `{ "error": { message, type, code } }`; mid-stream errors are SSE data frames + `[DONE]` |

Note: the original apps-plane endpoints (`/api/open/v1` apps / versions / messages) keep the `{ "code", "data" }` envelope — e.g. the Pages deploy flow in [deploy/weavefox-pages.md](../../deploy/weavefox-pages.md).

## Error codes

| Code | Meaning | Action |
|---|---|---|
| 401 | key invalid/expired | Check the Bearer credential |
| 403 | Missing scope (service not enabled or disabled) / not a Pages app / app dormant / content blocked (`content_filtered`) / model pool disabled by platform ops (`model_pool_not_configured`, llm & images only) / temporarily disabled by the platform | Call enable; check app status; change the content |
| 404 | Resource not found (e.g. wrong file/function id) | List first, then retry |
| 409 | agentbase project not provisioned | `PUT /cloud/apps/{publicId}/agentbase/project` first |
| 429 | Rate limited (`rate_limit_error`) or quota exhausted (`insufficient_quota`) | Back off (Retry-After); delete resources and retry |
| 400 | Param validation failed / upstream business failure (invalid AMap coordinates etc.) / retired mail params / URL rejected by safety rules | Fix per the message |
| 413 | Upload too large (oss 100MB) | Compress or split |
| 503 | Moderation or upstream unavailable | Retry |
| 504 | Upstream timeout (llm 240s) | Retry |
| 500 | Internal error / upstream failure passthrough (mail SMTP, dingtalk errcode≠0) | Fix per the message or retry |

## Quotas

- A quota value of `0` = unlimited on that dimension
- Rate limits apply per key and per subject; the values below are **registry defaults** — the platform may override them per workspace/app (policy chain global → workspace → app), so treat them as documentation defaults, not guarantees
- Quota/policy management lives in the platform admin console, not the open API — but **effective values are queryable** (see the next section)

| Slug | Quota dimension | Workspace pool default | App default | Metering shape | qps/qpm default |
|---|---|---|---|---|---|
| `llm` | tokens/month | 2,000,000 | 500,000 | counter (charged by actual usage) | 10/60 |
| `oss` | bytes (storage capacity) | 1 GiB | 200 MiB | gauge | 10/60 |
| `moderation` | calls/month | 10,000 | 10,000 | counter | 10/60 |
| `ocr` | calls/month | 500 | 100 | counter | 5/60 |
| `audio` | calls/month | 500 | 100 | counter | 5/60 |
| `images` | calls/month | 500 | 100 | counter | 2/30 |
| `mail` | calls/month | 1,000 | 200 | counter | 5/120 |
| `amap` | calls/month | 1,000 | 200 | counter | 5/60 |
| `dingtalk-notify` | calls/month | 10,000 | 10,000 | counter | 0/60 (no per-second limit) |
| `agentbase` | `projects` (workspace-level gauge, occupied on enable) = 10; `functions` per project = 3 | — | — | gauge | no call rate limiting |

## Query quotas

One endpoint, two depths — treat the tables above as documentation defaults and never hardcode them in your app.

`GET /api/open/v1/cloud/quotas` (scope `mcp:apps:read`):

- **no `publicId`** → quota **defaults** for every service (workspace-pool level only)
- **`?publicId={publicId}`** → **effective** values for that app: ownership-checked, each service's quota fields resolved along the global → workspace → app policy chain (unconfigured keys fall back to the defaults above); the response carries both the `workspace` and `app` layers

Response shape:

```json
{
  "services": {
    "llm": { "unit": "tokens", "metering": "counter", "quotas": { "tokens": { "workspace": 2000000, "app": 500000 } }, "qps": 10, "qpm": 60 }
  }
}
```

- `app: null` = the dimension has no app-level semantics (e.g. agentbase `projects` is workspace-level only); the defaults query omits `app` entirely
- `agentbase` omits `qps`/`qpm` (no call-rate limiting); `dingtalk-notify` returns `qps: 0` = no per-second limit (upstream DingTalk robots are per-minute limited natively)
- `metering`: `counter` = monthly traffic accumulation, `gauge` = standing capacity (oss storage bytes, agentbase resources)

## Relationship with MCP

The `@weavefox/cli` (wf CLI) provides an MCP channel for app management and Pages deployment (a tool-based flow). This directory treats the HTTP open API as the single source of truth; CLI/MCP are convenience wrappers — when semantics differ, the HTTP endpoints win.
