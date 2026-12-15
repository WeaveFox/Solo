# agentbase — BaaS project (provisioning & database)

One app provisions exactly one BaaS **project** (database + cloud functions). This file covers provisioning and database management; table design & permissions in [tables.md](tables.md), frontend data access in [client-sdk.md](client-sdk.md), cloud functions in [functions.md](functions.md).

> **Compatibility note**: Agentbase is an Appwrite-compatible BaaS — its database (tables / columns / indexes), account, and functions APIs map 1:1 to Appwrite's, and the official Appwrite SDKs (`appwrite` web SDK, `node-appwrite`) work against it unchanged. Where these docs are thin on SDK usage details, leaning on Appwrite's public documentation and community knowledge is safe: the APIs and SDK method signatures match.

Base `/api/open/v1/cloud/apps/{publicId}/agentbase` (management key; errors use the unified error shape, see [index.md](../index.md)).

**This is the development-time management plane**: provisioning and schema evolution, called by the developer / tooling. Generated app code **never** calls these endpoints — at runtime it talks to the project `endpoint` via the web SDK ([client-sdk.md](client-sdk.md)) and inside functions ([functions.md](functions.md)).

**Mandatory order: enable the service (see [index.md](../index.md)) → `PUT /project` → everything else.** Calling other endpoints before provisioning → 409.

## Capability boundaries

The schema surface is deliberately **append-only** — there are no delete-table or delete-column endpoints, so shipped apps can never have their referenced structure orphaned by an API call:

- **Tables**: create only; the only mutable part is permissions (no rename, no delete)
- **Columns**: append-only; new columns must be nullable (existing rows have no value for them)
- **Indexes**: create + delete (recreate instead of in-place edit)
- **Rows**: written by the **frontend SDK directly** against the project endpoint under table permissions (RLS) — the core BaaS capability; only privileged logic needs functions. The management API exposes rows **read-only** (inspection via the management key); functions bypass RLS for privileged writes (see [functions.md](functions.md), [auth.md](auth.md))

## Provision the project

`PUT /project`

Idempotent: the first call creates the project + default database; later calls return the same connection info.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | No | Name of the initial database, default `default`, ≤ 64 chars |

Response:

| Field | Type | Description |
|---|---|---|
| `created` | boolean | `true` = newly created; `false` = already existed |
| `projectId` | string | Project ID |
| `databaseId` | string | Default database ID |
| `endpoint` | string | Project API endpoint (for frontend direct connection) |

No credentials are issued — the frontend connects as a guest, constrained by table permissions. For login, users, and role-based access, see [auth.md](auth.md) (recommended patterns).

**Frontend SDK requirement**: use the Agentbase web SDK **major 24** (`npm install appwrite@^24`) — older majors do not provide the TablesDB API these docs use.

## Read connection info

`GET /project`

Response: `projectId` / `databaseId` / `endpoint` (same fields as above, without `created`).

## Read database schema

`GET /database/schema`

Response:

| Field | Type | Description |
|---|---|---|
| `mutationPolicy` | object | Capability boundary per resource (see below) |
| `mutationPolicy.tables` | string | `append-only` |
| `mutationPolicy.columns` | string | `append-only` |
| `mutationPolicy.indexes` | string | `create+delete` |
| `mutationPolicy.rows` | string | `read-only` — management-channel scope only; frontend row writes go through the SDK under table permissions |
| `database` | object | Database resource |
| `tables` | object[] | Tables with their columns / indexes / permissions |
| `total` | number | Table count |

## Create a table

`POST /database/tables`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | Yes | Table name (≤ 64 chars); the table ID is derived from it (lowercased, non-alphanumerics → `_`) |
| `columns` | body | `{key, type}[]` | No | Column definitions; types follow the Agentbase column catalog — `string` columns require `size` at creation (see [tables.md](tables.md)) |
| `indexes` | body | object[] | No | Index definitions (same shape as the index endpoint below) |
| `permissions` | body | string[] | No | Permission expressions `operation("role")` — format, roles table and auto-grants: see [auth.md](auth.md) |

Response: the created table object (same shape as a table in the schema response).

## Add columns

`POST /database/tables/{tableId}/columns`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `columns` | body | `{key, type}[]` | Yes | ≥ 1. **New columns must be nullable** — existing rows have no value |

Response: the updated table object.

## Update table permissions

`PUT /database/tables/{tableId}/permissions`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `permissions` | body | string[] | Yes | Permission expressions `operation("role")` (replaces the current one) — see [auth.md](auth.md) |

Response: the updated table object.

## Create an index

`POST /database/tables/{tableId}/indexes`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `key` | body | string | Yes | Index key |
| `type` | body | string | Yes | `key` \| `unique` \| `fulltext` |
| `attributes` | body | string[] | Yes | Indexed column names, ≥ 1 |

Response: the created index object. Indexes cannot be modified in place — delete then recreate.

## Delete an index

`DELETE /database/tables/{tableId}/indexes/{key}`

Deleting an index never touches data.

## Read rows

`GET /database/tables/{tableId}/rows`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | number | No | 1–20, default 10 |
| `offset` | query | number | No | Default 0 |
| `orderBy` | query | string | No | Column to sort by |
| `orderType` | query | string | No | `asc` (default) \| `desc` |
| *any other parameter* | query | string | No | **Equality filter** (`key=value`) |

Filter semantics: an unknown field → 400 with the list of available fields; values are coerced by column type (integer/double → number, boolean → `true`/`false`, else string).

Response:

| Field | Type | Description |
|---|---|---|
| `total` | number | Total matching rows |
| `rows` | object[] | Row data |

Rows are **read-only through this management API** (see `mutationPolicy`); the frontend writes rows via the SDK under table permissions (RLS), and functions bypass RLS for privileged writes.

## Quotas

- `projects`: workspace-level gauge; enabling agentbase occupies 1; default cap 10; exceeded → 429
- `functions` per project: default 3, see [functions.md](functions.md)

## publicConfig

`GET /cloud/apps/{publicId}/services` (see [index.md](../index.md)) projects `endpoint` / `projectId` / `databaseId`, for frontend direct connection.
