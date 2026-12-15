# agentbase — cloud functions (deploy & execute)

Base `/api/open/v1/cloud/apps/{publicId}/agentbase` (management key). Project provisioning is in [overview.md](overview.md).

Deploy / update / delete here are **development-time tooling**; generated app code executes functions via the web SDK `functions.createExecution()` — see [Frontend call chain](#frontend-call-chain).

## List functions

`GET /functions`

Response:

| Field | Type | Description |
|---|---|---|
| `total` | number | Function count |
| `functions[].id` | string | Function ID (used by update/delete/execute) |
| `functions[].name` | string | Function name |
| `functions[].enabled` | boolean | Enabled state |
| `functions[].runtime` | string | Runtime, e.g. `node-22` |
| `functions[].entrypoint` | string | Entry file, e.g. `main.js` |
| `functions[].timeout` | number | Timeout in seconds |
| `functions[].execute` | string | `users` \| `any` |
| `functions[].live` | boolean | Whether the active deployment is live |
| `functions[].latestDeploymentStatus` | string | `waiting` \| `processing` \| `building` \| `ready` \| `failed` |

## Deploy a function

`POST /functions`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | Yes | Function name, 1–64 chars. Deploying an exactly-same-name function **updates** it (does not consume new-function quota); a name differing only by case is rejected (400) |
| `code` | body | string | Yes | A **single ESM file**, entry `export default async ({ req, res, log, error }) => {}`; **≤ 1 MB** (UTF-8 bytes) |
| `dependencies` | body | `{pkg: version}` | No | npm-registry packages only (e.g. `{ "hono": "^4" }`) |
| `envVars` | body | `{key: value}` | No | Plain environment variables |
| `secretVarNames` | body | string[] | No | Names of app secrets to inject (values resolved server-side, never transit the API) |
| `timeout` | body | number | No | 1–900 s (default 15) |
| `execute` | body | string | No | `users` (default) \| `any` (anonymous, e.g. webhooks) |

Function permissions are **granted by the platform by default** — no configuration needed or possible. At execution the platform injects a dynamic API key (`x-appwrite-key`) with the fixed scope whitelist:

`rows.read` / `rows.write` / `documents.read` / `documents.write` / `users.read` / `users.write`

- `documents.*` is the legacy-endpoint alias of `rows.*` (same data; both granted so either API style works)
- Deliberately **excluded**: structure changes (tables / columns / indexes) and storage
- The deploy API accepts **no** scope configuration; the response's `scopes` field echoes the fixed grant

Response:

| Field | Type | Description |
|---|---|---|
| `functionId` | string | Function ID |
| `functionName` | string | Function name |
| `deploymentStatus` | string | `ready` \| `waiting` \| `processing` \| `building` \| `failed` |
| `isNew` | boolean | `true` = first deploy of this name; `false` = update |
| `secretVarNames` | string[] | Secrets that will be injected |
| `scopes` | string[] | **Fixed platform grant** (rows / documents / users read+write) — not configurable via the deploy API |

`deploymentStatus` semantics:

- `ready` — build finished within the 30 s sync wait (typical for warm redeploys)
- `waiting` / `processing` / `building` — deploy **accepted**, build still running: **poll `GET /functions`** until `ready` before executing. Cold builds (first deploy, dependency install) often exceed the sync wait — treat a non-`ready` response as "poll later", never as failure
- a genuinely failed build (code bug) → HTTP 500 error
- **Executions hit the previous deployment until the new one reaches `ready`** — after a `waiting`/`building` deploy, do not re-verify changes until the status is `ready` (a probe can silently return the old code)

## Update function configuration

`PUT /functions/{functionId}`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `timeout` | body | number | No | 1–900 s |
| `execute` | body | string | No | `users` \| `any` |

**Built-in functions cannot be updated or deleted.**

## Delete a function

`DELETE /functions/{functionId}`

## Execute a function

`POST /functions/{functionId}/execution`

Synchronous execution — a **short-step primitive** (default function timeout 15 s): keep functions fast and split long work into steps.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `method` | body | string | No | HTTP method the function sees (`GET` \| `POST` \| `PUT` \| `PATCH` \| `DELETE`) |
| `path` | body | string | No | Request path the function sees (reaches router routing); **query params must be embedded here** (e.g. `/amap/weather?city=330100`) — there is no separate `query` param, `req.query` is parsed from it. Query **values arrive URL-encoded** (`?search=%E4%BA%91` → `req.query.search === '%E4%BA%91'`) — `decodeURIComponent` before using them as terms |
| `headers` | body | `{key: value}` | No | Request headers the function sees |
| `body` | body | string | No | Request body (string) |

Response:

| Field | Type | Description |
|---|---|---|
| `executionId` | string | Execution ID |
| `status` | string | e.g. `completed` |
| `responseStatusCode` | number | HTTP status returned by the function |
| `responseBody` | string | Response body returned by the function |
| `duration` | number | Execution duration (ms) |
| `errors` | string[] | Execution errors, if any |
| `logs` | string[] | Function logs (may include engine notices, e.g. SDK SemVer warnings — informational, not errors) |

Note: the `headers` execution param **rejects any header starting with `x-appwrite-`** — user identity cannot be forged, so **user-gated routes (`execute: "users"`, admin-label gates) cannot be smoke-tested headless** via this endpoint. Verify headless only what has no user-state dependency; verify the rest from the frontend (functions hardened with `onError` keep the stack reachable in `logs`).

## Deployment essentials

- `dependencies` accepts npm-registry packages only
- The platform injects automatically: `APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID` / `APPWRITE_DATABASE_ID`, plus **`WEAVEFOX_API_KEY` (service key)** — the function uses it to call other cloud services (llm / oss / mail / amap / dingtalk-notify ...); this is the only delivery path for the service key
- Functions automatically get a fixed whitelist of database/user read-write permissions: rows / documents / **users** read+write (never structure changes or storage) — the basis for user-management and data-writing functions, see [auth.md](auth.md) Pattern 3

## Security

**Code is scanned before every deploy** — flagged code is rejected with an error listing line numbers, the original code, and fix suggestions. Do not attempt to bypass the scan by rewriting flagged patterns via string concatenation or obfuscation (alias indirection is detected too). Rejected patterns:

- **Dynamic code execution**: `eval()` / `new Function()` / `process.binding()` — direct calls, unshadowed globals, and one-hop variable aliases (`const e = eval; e(...)`)
- **Restricted Node modules**: `fs`, `fs/promises`, `fs-extra`, `child_process`, `worker_threads`, `vm`
- **Credential exfiltration**: returning `x-appwrite-key` / `x-appwrite-user-jwt` / `WEAVEFOX_API_KEY` to the client (inside `res.json` / `res.send` args), or sending them off-platform via `fetch` — `x-appwrite-*` headers may only go to `APPWRITE_ENDPOINT`; the service key (`WEAVEFOX_API_KEY`) may only go to the platform data plane (`https://www.weavefox.cn`). Header-name string concatenation and domain-lookalike bypasses (`weavefox.cn.evil.com`) are detected as well.
- **Hardcoded secret literals**: known credential shapes (`sk-…` OpenAI, `sk-ant-…` Anthropic, `AKIA…` AWS, `ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_…` GitHub) or long strings assigned to secret-named variables

**Secrets discipline**: never hardcode keys or tokens — declare them as app secrets and reference by name via `secretVarNames` (resolved server-side; values never transit the API); `envVars` is for non-sensitive values only (e.g. endpoint URLs). **Before referencing, confirm the exact secret name with the user** — the open API has no secrets endpoints, and a missing or misspelled name provides no value at runtime. If the secret does not exist yet, give the user the direct link — `https://www.weavefox.cn/apps/{publicId}/cloud` (the app workspace's cloud page → **secret management**; console-only, the open API has no secrets endpoints): create it with the exact name, then redeploy the function referencing the same name.

**Execution security semantics**:

- The injected scoped key is **project-level and bypasses table/row permissions** — it can read every user's rows. Row-level isolation must be enforced in your code (e.g. filter queries by the caller's `userId`); batch calls (`updateRows` / `deleteRows`) without conditions affect the whole table.
- **Never return `x-appwrite-key` or `x-appwrite-user-jwt` to the client** or forward them to any non-platform endpoint.

## Execution context (`req` / `res`)

The entry receives `{ req, res, log, error }`:

| `req` field | Description |
|---|---|
| `method` | HTTP method (from the execution `method` param) |
| `path` | Request path without query string, e.g. `/users/abc` (from the execution `path` param) |
| `query` | Query params object, e.g. `{ page: '1' }` |
| `headers` | Request headers — includes the injected `x-appwrite-key` / `x-appwrite-user-id` / `x-appwrite-user-jwt` |
| `body` | Raw request body — string, or parsed object for JSON payloads |
| `bodyText` / `bodyJson` / `bodyBinary` | Typed body accessors |
| `log` / `error` | Log streams, surfaced in the execution response `logs` / `errors` |

| `res` method | Description |
|---|---|
| `res.json(data)` | JSON response |
| `res.text(string, statusCode?)` | Plain-text response with optional status code |
| `res.send(string)` | Raw response |

## Multi-endpoint functions (Hono)

One function serving several routes: use **Hono** (industry-standard Fetch-API router) instead of a hand-written `switch` on the path. Add `"hono": "^4"` to `dependencies` and use the adapter shim below — the current runtime predates the native `req.raw` Web-standard request context, so this shim is the current standard.

```js
import { Hono } from 'hono';

const app = new Hono();
app.get('/', (c) => c.json({ ok: true }));
app.get('/hello/:name', (c) => c.json({ hello: c.req.param('name') }));
app.post('/echo', async (c) => c.json({ body: await c.req.json() }));

// Uncaught errors: stack to the execution log, message to the client — a bare
// "Internal Server Error" text is undebuggable; always ship this in multi-route functions
app.onError((err, c) => {
  c.env?.error?.('onError: ' + (err?.stack ?? String(err)));
  return c.json({ error: err?.message ?? String(err) }, 500);
});

// Adapter shim: Agentbase context {req, res} -> Web-standard Request; Response -> res
export default async (context) => {
  const { req, res, log, error } = context;
  const method = req.method ?? 'GET';
  const qs = req.query && Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
  const url = 'http://internal' + (req.path ?? '/') + qs;
  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    if (req.bodyBinary) body = req.bodyBinary;
    else if (typeof req.bodyText === 'string') body = req.bodyText;
    else if (req.bodyJson !== undefined) body = JSON.stringify(req.bodyJson);
  }
  const request = new Request(url, { method, headers: req.headers ?? {}, body });
  const response = await app.fetch(request, { log, error });
  return res.text(await response.text(), response.status);
};
```

Deploy declaration (required — the scaffold only preinstalls `node-appwrite@24.0.0` (exact pin; keep major 24 if you import it yourself), it does **not** bundle `hono`):

```json
{ "name": "api", "dependencies": { "hono": "^4" }, "code": "<the code above>", "timeout": 30, "execute": "any" }
```

Verified behaviors (all three route styles returned 200: root / path-param / POST JSON body):

- Routes match the execution `path` (the `path` execution param reaches Hono routing)
- Injected headers arrive on the request: read them with `c.req.header()` (e.g. `x-appwrite-user-id`)
- Logging: pass the context as Hono env (`app.fetch(request, { log, error })`) and call `c.env.log()` / `c.env.error()` inside routes
- Binary bodies pass through via `req.bodyBinary`
- Single-endpoint functions keep the plain `export default async ({ req, res }) => {}` signature — the shim is only for multi-route code

## Typical scenarios

| Scenario | Pattern |
|---|---|
| Proxy AI / third-party APIs | Call the upstream with the key injected via `secretVarNames` — the key never reaches the frontend |
| CORS / cross-origin | Target API without CORS support → call it server-side from the function |
| Server-side data processing | Aggregations, callback persistence, cross-user writes that RLS forbids the frontend — the fixed scope grant covers rows / documents / users |
| User management / admin routes | `Users` API behind an `admin` label gate — see [auth.md](auth.md) Pattern 3 |

## Quotas

Functions per project (`functions`): default 3; exceeded → 429 (delete functions and retry).

## Frontend call chain

- **Frontend → function**: the static Pages artifact (holds no keys) executes functions with the web SDK `functions.createExecution()` — access gated by the function's `execute` permission. **Param names differ between the two channels**: the web SDK object param for the path is **`xpath`** (`{ functionId, xpath, method (default `POST`), body, headers }`), while the management-plane execution param above is **`path`** — passing `path` to the web SDK is silently ignored and every execution lands on `/`. Query params go inside `xpath`
- **Function → cloud services**: `fetch('https://www.weavefox.cn/api/v1/cloud/…', { headers: { Authorization: 'Bearer ' + process.env.WEAVEFOX_API_KEY } })` — per-service endpoints in [index.md](../index.md)
