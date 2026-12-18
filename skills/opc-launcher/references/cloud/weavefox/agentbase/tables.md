# Tables — design & permissions

Design reference for tables created through the management API (endpoint shapes in [overview.md](overview.md)). **The management API is development-time structure setup** — the app runtime never calls it; all data access happens via the frontend SDK ([client-sdk.md](client-sdk.md)).

## Structural rules

- **RLS is always on** — every table is created with row security enforced; access is governed purely by permission expressions.
- **Append-only structure**: tables cannot be renamed or deleted, columns cannot be removed, and there are no migrations. Evolve a table by **adding columns** (must be optional) or create a new table.
- The table ID derives from the name: lowercased, non-alphanumerics → `_` (`"User Posts"` → `user_posts`).
- New columns added after creation must be `required: false` (required-only applies to columns passed at table creation).

## Column types

| Type | Extra attributes | Notes |
|---|---|---|
| `string` | `size` — **required at creation** (omit → 400 `Invalid or missing size for string attribute '<key>'`) | Free text; columns added later use the platform default size |
| `integer` | `min`, `max` | Signed integer |
| `float` | `min`, `max` | Decimal type — use `float`, not `double` |
| `boolean` | | |
| `datetime` | | ISO 8601 string |
| `email` | | Validated email format |
| `ip` | | Validated IP address |
| `url` | | Validated URL |
| `enum` | `elements: []` | Closed value set |
| `relationship` | `relatedTableId`, `relationType` (default `oneToOne`), `twoWay`, `twoWayKey`, `onDelete` (default `cascade`) | Cross-table relation |

- Any column accepts `array: true` (array-of-type column) and `default`.
- An unsupported type is rejected with `Unsupported column type: <type>`.

## Indexes

| Type | Purpose |
|---|---|
| `key` | Plain index for queries |
| `unique` | Disallow duplicates |
| `fulltext` | Text search — **required** for the `Query.search` method |

- Indexes cannot be edited in place — delete then recreate with the same key.
- Create an index for every column you filter or sort on; for multi-column queries, a composite index (`attributes: [a, b]`) yields optimal performance.

## Permissions

Expressions use the `operation("role")` format — `operation` ∈ `read` / `create` / `update` / `delete`, `role` ∈ `users` (logged-in) / `guests` / `any` / `label:<roleKey>` (validated against the roles table, see [auth.md](auth.md)):

| Expression | Meaning |
|---|---|
| `read("any")` | Public read |
| `create("users")` | Logged-in users may create rows |
| `read("users")` | Logged-in users may read |
| `update("label:admin")` | Admin role may update |
| `delete("label:admin")` | Admin role may delete |

Omitting `permissions` leaves the table accessible only to the auto-granted `label:admin` full set.

### Two permission layers

| Layer | Set by | Controls |
|---|---|---|
| table level | table create / `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions` | who may operate on the table |
| row level | row creation — the creator attaches permissions (frontend SDK or function) | who may operate on a specific row |

- `create` only takes effect at table level.
- `read` / `update` / `delete` can be granted at either level — a grant at **either** level allows access.

### Typical permission designs

1. **Public content** (e.g. blog posts — anyone reads, logged-in users create):

```json
"permissions": ["read(\"any\")", "create(\"users\")"]
```

2. **Shared by logged-in users** (all logged-in users read/write every row):

```json
"permissions": ["read(\"users\")", "create(\"users\")", "update(\"users\")", "delete(\"users\")"]
```

3. **Private rows (recommended)** — table level grants `create("users")` only; the creator restricts each row with row-level permissions at creation:

```javascript
import { Permission, Role } from 'appwrite';

await tablesDB.createRow({
  databaseId,
  tableId,
  rowId: ID.unique(),
  data,
  permissions: [
    Permission.read(Role.user(userId)),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ],
});
```

> **Do not** grant table-level `read("users")` / `update("users")` / `delete("users")` for private data: a table-level grant already allows access, and row-level rules cannot narrow it.

4. **Admin-only**: omit `permissions` (the auto `label:admin` grants take effect).

## Roles table

If you use `label:` roles, create the `roles` table and grant client roles **read only** — role definitions are not end-user data (seeding and management: see [auth.md](auth.md)).

## Management-channel row access

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/rows` (management key) is **read-only inspection** — limit 1–20 (default 10), offset, `orderBy` + `orderType` (`asc`/`desc`), and equality filters as query params validated against the table's columns. App writes go through the frontend SDK / functions, never through this endpoint.
