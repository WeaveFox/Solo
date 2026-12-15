# agentbase — cloud functions (deploy & execute)

Base `/api/open/v1/apps/{publicId}/agentbase` (management key). Project provisioning is in [overview.md](overview.md).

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

Response:

| Field | Type | Description |
|---|---|---|
| `functionId` | string | Function ID |
| `functionName` | string | Function name |
| `deploymentStatus` | string | `ready` \| `waiting` \| `processing` \| `building` \| `failed` |
| `isNew` | boolean | `true` = first deploy of this name; `false` = update |
| `secretVarNames` | string[] | Secrets that will be injected |
| `scopes` | string[] | Database/user scopes granted to the function |

`deploymentStatus` semantics:

- `ready` — build finished within the 30 s sync wait (typical for warm redeploys)
- `waiting` / `processing` / `building` — deploy **accepted**, build still running: **poll `GET /functions`** until `ready` before executing. Cold builds (first deploy, dependency install) often exceed the sync wait — treat a non-`ready` response as "poll later", never as failure
- a genuinely failed build (code bug) → HTTP 500 error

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
| `path` | body | string | No | Request path the function sees (reaches router routing) |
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
| `logs` | string[] | Function logs |

## Deployment essentials

- `dependencies` accepts npm-registry packages only
- The platform injects automatically: `APPWRITE_ENDPOINT` / `PROJECT_ID` / `DATABASE_ID`, plus **`WEAVEFOX_API_KEY` (service key)** — the function uses it to call other cloud services (llm / oss / mail / amap / dingtalk-notify ...); this is the only delivery path for the service key
- Functions automatically get a fixed whitelist of database/user read-write permissions

## Multi-endpoint functions (Hono)

One function serving several routes: use **Hono** (industry-standard Fetch-API router) instead of a hand-written `switch` on the path. Add `"hono": "^4"` to `dependencies` and use the adapter shim below — the current runtime predates the native `req.raw` Web-standard request context, so this shim is the current standard.

```js
import { Hono } from 'hono';

const app = new Hono();
app.get('/', (c) => c.json({ ok: true }));
app.get('/hello/:name', (c) => c.json({ hello: c.req.param('name') }));
app.post('/echo', async (c) => c.json({ body: await c.req.json() }));

// Adapter shim: Appwrite context {req, res} -> Web-standard Request; Response -> res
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

Deploy declaration (required — the scaffold only preinstalls `node-appwrite`, it does **not** bundle `hono`):

```json
{ "name": "api", "dependencies": { "hono": "^4" }, "code": "<the code above>", "timeout": 30, "execute": "any" }
```

Verified behaviors (all three route styles returned 200: root / path-param / POST JSON body):

- Routes match the execution `path` (the `path` execution param reaches Hono routing)
- Appwrite headers arrive on the request: read them with `c.req.header()` (e.g. `x-appwrite-user-id`)
- Logging: pass the context as Hono env (`app.fetch(request, { log, error })`) and call `c.env.log()` / `c.env.error()` inside routes
- Binary bodies pass through via `req.bodyBinary`
- Single-endpoint functions keep the plain `export default async ({ req, res }) => {}` signature — the shim is only for multi-route code

## Quotas

Functions per project (`functions`): default 3; exceeded → 429 (delete functions and retry).

## Frontend call chain (recommended architecture)

```
Frontend (static artifact deployed on Pages)
   └─ POST /api/open/v1/apps/{publicId}/agentbase/functions/{id}/execution (or Appwrite SDK direct execution)
         └─ inside the function: process.env.WEAVEFOX_API_KEY → /api/v1/cloud/*
```
