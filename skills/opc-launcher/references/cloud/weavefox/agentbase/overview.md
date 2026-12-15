# agentbase — BaaS project (provisioning & database)

One app provisions exactly one BaaS **project** (database + cloud functions). This file covers provisioning and database management; cloud functions are in [setup-functions.md](setup-functions.md).

Base `/api/open/v1/apps/{publicId}/agentbase` (management key; errors use the unified error shape, see [index.md](../index.md)).

**Mandatory order: enable agentbase → `PUT /project` → everything else.** Calling other endpoints before provisioning → 409.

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

No credentials are issued — the frontend connects as a guest, constrained by table permissions.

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
| `mutationPolicy.rows` | string | `read-only` |
| `database` | object | Database resource |
| `tables` | object[] | Tables with their columns / indexes / permissions |
| `total` | number | Table count |

## Create a table

`POST /database/tables`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | Yes | Table name (≤ 64 chars); the table ID is derived from it (lowercased, non-alphanumerics → `_`) |
| `columns` | body | `{key, type}[]` | No | Column definitions; types follow Appwrite column types (string / integer / double / boolean / datetime / enum / relationship …) |
| `indexes` | body | object[] | No | Index definitions (same shape as the index endpoint below) |
| `permissions` | body | string[] | No | Table permissions |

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
| `permissions` | body | string[] | Yes | Permission set (replaces the current one) |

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

Rows are **read-only** here; writes go through deployed functions only (see `mutationPolicy`).

## Quotas

- `projects`: workspace-level gauge; enabling agentbase occupies 1; default cap 10; exceeded → 429
- `functions` per project: default 3, see [setup-functions.md](setup-functions.md)

## publicConfig

`GET /apps/{publicId}/cloud-services` (see [index.md](../index.md)) projects `endpoint` / `projectId` / `databaseId`, for frontend direct connection.
