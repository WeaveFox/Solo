# agentbase — BaaS project (provisioning & database)

One app provisions exactly one BaaS **project** (database + cloud functions). This file covers provisioning and database management; table design & permissions in [tables.md](tables.md), frontend data access in [client-sdk.md](client-sdk.md), cloud functions in [functions.md](functions.md).

> **Compatibility note**: Agentbase exposes an Appwrite-compatible API — its database (tables / columns / indexes), account, and functions APIs map 1:1 to Appwrite's, and the official `appwrite` web SDK and `node-appwrite` server SDK work against it unchanged. Where these docs are thin on SDK usage details, Appwrite's public SDK documentation applies: the method signatures match.

All endpoints are management-plane under `/api/open/v1/cloud/apps/{publicId}/agentbase/*` (management key; errors use the unified error shape, see [index.md](../index.md)).

**This is the development-time management plane**: provisioning and schema evolution, called by the developer / tooling. Generated app code **never** calls these endpoints — at runtime it talks to the project `endpoint` via the web SDK ([client-sdk.md](client-sdk.md)) and inside functions ([functions.md](functions.md)).

**Mandatory order: enable the service (see [index.md](../index.md)) → `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` → everything else.** Other endpoints return 403 until the service is enabled and 409 until the project is provisioned.

## Capability boundaries

The schema surface is deliberately **append-only** — there are no delete-table or delete-column endpoints, so shipped apps can never have their referenced structure orphaned by an API call:

- **Tables**: create only; the only mutable part is permissions (no rename, no delete)
- **Columns**: append-only; new columns must be nullable (existing rows have no value for them)
- **Indexes**: create + delete (recreate instead of in-place edit)
- **Rows**: written by the **frontend SDK directly** against the project endpoint under table permissions (RLS) — the core BaaS capability; only privileged logic needs functions. The management API exposes rows **read-only** (inspection via the management key); functions bypass RLS for privileged writes (see [functions.md](functions.md), [auth.md](auth.md))

## Provision the project

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project`

Idempotent: the first call creates the project + default database; later calls return the same connection info. Every call also **grants the caller the `admin` label** (merged, idempotent — see [Users](#users-role-assignment)).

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

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`

Response: `projectId` / `databaseId` / `endpoint` (same fields as above, without `created`).

## Read database schema

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/schema`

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

Returns up to 25 tables, most recently updated first; `total` is the full table count.

## Create a table

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | string | Yes | Table name (≤ 64 chars); the table ID is derived from it (lowercased, non-alphanumerics → `_`) |
| `columns` | body | `{key, type}[]` | No | Column definitions; types follow the Agentbase column catalog — `string` columns require `size` at creation (see [tables.md](tables.md)) |
| `indexes` | body | object[] | No | Index definitions (same shape as the index endpoint below) |
| `permissions` | body | string[] | No | Permission expressions `operation("role")` — format, roles table and auto-grants: see [auth.md](auth.md) |

Response: the created table object (same shape as a table in the schema response).

## Add columns

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/columns`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `columns` | body | `{key, type}[]` | Yes | ≥ 1. **New columns must be nullable** — existing rows have no value |

Response: the updated table object.

## Update table permissions

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `permissions` | body | string[] | Yes | Permission expressions `operation("role")` (replaces the current one) — see [auth.md](auth.md) |

Response: the updated table object.

## Create an index

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/indexes`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `key` | body | string | Yes | Index key |
| `type` | body | string | Yes | `key` \| `unique` \| `fulltext` |
| `attributes` | body | string[] | Yes | Indexed column names, ≥ 1 |

Response: the created index object. Indexes cannot be modified in place — delete then recreate.

## Delete an index

`DELETE /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/indexes/{key}`

Deleting an index never touches data.

## Read rows

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/rows`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | number | No | 1–20, default 10 |
| `offset` | query | number | No | Default 0 |
| `orderBy` | query | string | No | Column to sort by |
| `orderType` | query | string | No | `asc` (default) \| `desc` |
| *any other parameter* | query | string | No | **Equality filter** (`key=value`) |

Filter semantics: an unknown field → 400 with the list of available fields; values are coerced by column type (integer → number, boolean → `true`/`false`, else string).

Response:

| Field | Type | Description |
|---|---|---|
| `total` | number | Total matching rows |
| `rows` | object[] | Row data |

Rows are **read-only through this management API** (see `mutationPolicy`); the frontend writes rows via the SDK under table permissions (RLS), and functions bypass RLS for privileged writes.

## Users (role assignment)

Role labels are granted through the management plane (control-plane operation, no app runtime logic involved). Admin rights come from the `admin` label; several users can hold it. `PUT /project` grants it to the provisioning caller (merged, idempotent), so a fresh project starts with one admin; other users start with no labels. Grant or revoke the label via the endpoint below. To act as an admin from the app (e.g. seeding the roles table), log in via the WeaveFox OAuth flow — see [auth.md](auth.md).

### List users

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/users`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `userId` | query | string | No | Exact match on user id |
| `email` | query | string | No | Exact match on email |
| `name` | query | string | No | Exact match on name |
| `label` | query | string | No | Label filter (e.g. `label=admin` lists users holding the admin label) |
| `search` | query | string | No | Substring match over `name` / `email` / `userId` |
| `limit` | query | number | No | 1–20, default 10 |
| `offset` | query | number | No | Default 0 |

Parameters AND-combine when given together (e.g. `?userId=…&label=admin` = "this user, if they hold admin").

Response: `{ total, users: [{ id, name, email, labels, createdAt }] }`. OAuth-linked users may have an empty email — email filters cannot match them until an email is set.

### Merge-update user labels

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/labels`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | string | Yes | Target user (e.g. from the frontend `account.get()` or the list above) |
| `add` | body | string[] | No* | Labels to grant (e.g. `["admin"]`) |
| `remove` | body | string[] | No* | Labels to revoke |

\* At least one of `add` / `remove` must be non-empty, otherwise 400 (each array ≤ 50 labels, label 1–128 chars). Merge semantics — existing labels are preserved; idempotent; response `{ userId, labels }`. Several users can hold `admin` at once — grant or revoke per user as needed. A user holding `admin` can manage everything the auto `label:admin` grants cover (e.g. seeding the `roles` table via the frontend SDK).

### User activity logs

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/logs`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | number | No | 1–20, default 10 |
| `offset` | query | number | No | Default 0 |

Response: `{ total, logs: [{ event, mode, ip, actor, time }] }` — the user's account events (e.g. `session.create` logins).

## Quotas

Caps for `projects` (per workspace) and `functions` (per project) are platform-managed; exceeding → 429. Current values: `GET /api/open/v1/cloud/quotas` (see [../index.md](../index.md)).

## Connection info

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/project` returns `endpoint` / `projectId` / `databaseId` for frontend direct connection. The service list endpoint does not carry connection details.
