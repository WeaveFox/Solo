# agentbase — auth & roles (recommended patterns)

The open API ships raw BaaS primitives: it does **not** provision a built-in auth service. Users, login, and role-based access are built by you on Agentbase's native capabilities. This file documents the recommended patterns and the boundaries the platform enforces — everything here is guidance, not platform-managed behavior.

## Platform-enforced boundaries

- Users live in Agentbase's **built-in user collection** — never create a business user table; the frontend reaches it through the Agentbase Account API (SDK `account`).
- **RLS is always on** — every table is created with row security enabled.
- **Permission strings are validated** on table create and permissions update. Format `operation("role")`:

  | Expression | Meaning |
  |---|---|
  | `read("any")` | Public read (anyone) |
  | `create("users")` | Logged-in users can create |
  | `update("label:admin")` | `admin` role can update |
  | `delete("label:admin")` | `admin` role can delete |

  operation ∈ `read` / `create` / `update` / `delete`; role ∈ `any` (everyone) / `users` (logged-in) / `guests` (anonymous) / `label:<roleKey>`. Invalid format or unknown role → 400.
- **`label:` permissions require a roles table** — tableId must be exactly `roles` in the project database, and every referenced role key must exist as a row in it.
- **`label:admin` is auto-granted**: every table automatically receives read/create/update/delete for `label:admin` (appended by the platform). Tables created with empty permissions are therefore **admin-only**.
- **Admin rights come from the `admin` label; several users can hold it.** A fresh project has exactly one — `PUT /project` grants the provisioning caller (merged, idempotent); everyone else starts with none. The label takes effect through a logged-in session — log in via the OAuth flow (Pattern 1) to act as admin. Grant or revoke it per user via the management-plane users endpoints (`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/labels` with `{"add": ["admin"]}`, see [overview.md](overview.md)) — a control-plane operation, not app runtime logic.
- **Row writes flow through the frontend SDK** under table permissions (RLS-enforced) — the management rows endpoint is read-only (inspection only). Functions bypass RLS for privileged writes (seeding role rows, aggregation, cross-user writes).
- **Function execution scope (platform-granted, not configurable)**: functions run with an injected scoped key covering rows / documents / **users** read+write — never structure changes (tables/columns/indexes) and never storage. The deploy API accepts no scope configuration.
- Never ship the management key to the frontend. The frontend only needs `endpoint` + `projectId` (from `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`).

## Pattern 1 — WeaveFox OAuth2 login (default recommended)

The recommended default for products that need accounts: the user logs in through the WeaveFox authorization page and the platform creates the user and session automatically — no password handling in your app. Email/password is an alternative only on explicit product request (see below). Install the web SDK on **major 24** (`npm install appwrite@^24`); `endpoint` / `projectId` come from `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`.

### Flow

1. **Initiate** — redirect the browser to the authorization page with a CSRF `state`:

```javascript
import { Client, Account, ID } from 'appwrite';

const client = new Client().setEndpoint('<PROJECT_ENDPOINT>').setProject('<PROJECT_ID>');
const account = new Account(client);

const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
sessionStorage.setItem('oauth_state', state);
const params = new URLSearchParams({
  client_id: 'weavefox-appwrite-app',
  redirect_uri: window.location.href,
  state,
});
window.location.href = 'https://www.weavefox.cn/api/oauth/authorize?' + params.toString();
```

2. **Handle the callback** (on page load, before anything else): validate `state` against `sessionStorage` (CSRF), take `userId` + `secret` from the URL query, create the session, clean the URL:

```javascript
const params = new URLSearchParams(window.location.search);
const state = params.get('state');
const storedState = sessionStorage.getItem('oauth_state');
if (state && storedState && state !== storedState) {
  window.history.replaceState(null, '', window.location.pathname);
} else if (state && storedState) {
  sessionStorage.removeItem('oauth_state');
}
const userId = params.get('userId');
const secret = params.get('secret');
if (userId && secret) {
  await account.createSession(userId, secret);
  window.history.replaceState(null, '', window.location.pathname);
}
```

3. **Read the login state** (call on page load): `const user = await account.get()` — returns the user (`$id` / `name` / `labels` / `prefs.userId` / `$createdAt` / `$updatedAt` / `status`; the provisioning caller sees `labels` containing `admin`) or throws when guest → show a login button wired to step 1.

4. **Logout**: `await account.deleteSession({ sessionId: 'current' })`.

Notes:

- `client_id` must be the reserved value **`weavefox-appwrite-app`** — it routes the authorization through the platform's account/session issuance (the platform account is created and linked automatically — at provisioning for the app's provisioning caller, on first login for everyone else).
- `redirect_uri` is the page that runs the callback; the platform redirects back with `userId` + `secret` + `state` query params.
- **Local development**: keep the authorization entry at the production platform base (`https://www.weavefox.cn`) — the platform is remote even when your app runs locally. Run your dev server on `localhost` uniformly: off the app share domains, `redirect_uri` uses the **loopback form** `http://localhost:<port>/<page>?publicId=<appPublicId>` — the app's `publicId` as a query param (the platform extracts the target app from it).
- Roles (`labels`) are granted either via the management-plane users endpoints (owner operation, see [overview.md](overview.md)) or by your own functions (Pattern 3); `account.get()` returns them for gating.

### Email/password (alternative — explicit request only)

Implement password login only when the product explicitly asks for it; username/password **admin** schemes are not supported.

```javascript
// Register
await account.create({ userId: ID.unique(), email: 'user@example.com', password: '...', name: '用户名' });

// Login
await account.createEmailPasswordSession({ email: 'user@example.com', password: '...' });

// Current user / logout — same as the OAuth flow above
```

**Password reset has no platform plumbing**: implement it in your own function (Pattern 3) — e.g. store a verification code in a table with expiry, deliver it through your own channel (e.g. the `mail` cloud service called via `WEAVEFOX_API_KEY`), then `users.updatePassword` after code validation.

## Pattern 2 — Role-based access control (roles table)

Create the roles table once via the management API (setup step) — tableId derives from the name and must end up exactly `roles`:

| Column | Type | Notes |
|---|---|---|
| `key` | string | Role key used as `label:<key>` in permissions |
| `name` | string | Display name |
| `description` | string | Optional |

Role **rows** are seeded via the frontend SDK by a user holding the `admin` label — the provisioning caller is the initial holder (auto-granted by `PUT /project`): log in to the app through the WeaveFox OAuth flow (Pattern 1) and confirm `account.get()` returns `labels` containing `admin`. The platform's auto `label:admin` grants cover row writes on every table, so no bootstrap function is needed. The roles table should grant **read** to client roles and **no write** beyond that (role definitions are not end-user data). E.g. seed `admin` (`key: "admin"`) plus business roles (`editor`, ...). Role keys referenced by `label:` permissions are validated against these rows on every table create / permissions update.

Permission expression format, the two permission layers, and typical permission designs (public / shared / **private rows** / admin-only): see [tables.md](tables.md) Permissions.

## Pattern 3 — Server-side auth logic (your own functions)

Deploy functions via the standard flow (see [functions.md](functions.md)). At execution the platform injects a scoped key (`x-appwrite-key`) covering rows / documents / **users** read+write — enough for user management and data writing, deliberately excluding structure changes and storage. Execution security semantics (the key bypasses table/row permissions; never echo injected headers): see [functions.md](functions.md) Security.

### Caller identity & role gating

| Header | Meaning |
|---|---|
| `x-appwrite-user-id` | Caller's user ID (present on executions triggered by a logged-in user) |
| `x-appwrite-user-jwt` | Caller's session JWT — read their own profile/labels with it |

- A missing user header = unauthenticated caller — reject privileged branches explicitly.
- Read the caller's own labels via their JWT (no `users` scope needed):

```javascript
import { Client, Account } from 'node-appwrite';

const me = await new Account(
  new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT)
    .setProject(process.env.APPWRITE_PROJECT_ID)
    .setJWT(req.headers['x-appwrite-user-jwt']),
).get();

if (!me.labels.includes('admin')) return res.json({ error: 'forbidden' });
```

- Read the role dictionary (`roles` table) with the injected key (`rows.read`).

Typical function responsibilities:

- **User management (admin routes)** — the `Users` API (server SDK, via the injected key): list users, update name / labels / status, reset password (`users.updatePassword`, min 8 chars). Gate by requiring the `admin` label (above). Searching users:
  - `Query.contains('name' | 'email', term)` works on `users.list`, including combined in `Query.or([...])` — substring match
  - `Query.equal('name' | 'email', …)` = exact match
  - Agentbase's `users.list({ search })` param is **token-based full-text search** (matches whole tokens, e.g. `john`; Chinese substrings of a name may not tokenize-match) — for **substring** search use `Query.contains` instead
  - Execution query values arrive **URL-encoded** — `decodeURIComponent` before passing them as search terms
  - OAuth-linked users may have an empty `email` on the Agentbase user record — email-based search cannot match them until an email is set

```javascript
// User search + role grant (inside an admin-gated route)
import { Client, Users, Query } from 'node-appwrite';

const users = new Users(
  new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT)
    .setProject(process.env.APPWRITE_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key']),
);

// 搜索：执行通道的 query 值是 URL 编码的，先解码再作为检索词
const term = decodeURIComponent(req.query.search ?? '');
const page = await users.list({
  queries: [Query.or([Query.contains('name', term), Query.contains('email', term)])],
});

// labels 更新是整体替换：先读后合并，盲写会抹掉既有标签（如默认的 normal）
const user = await users.get({ userId: targetUserId });
const labels = Array.from(new Set([...(user.labels ?? []), 'admin']));
await users.updateLabels({ userId: targetUserId, labels });
```
- **Row writes** — create rows on behalf of logged-in users with row-level permissions (`Permission.read(Role.user(userId))` / update / delete); insert role rows into `roles`.
- **Password reset** — verification-code flow: store the code in a table with expiry, deliver it via your own channel, validate + `users.updatePassword`.

Choose the function's `execute` mode per route shape: `users` (default) requires a logged-in caller; `any` for anonymous endpoints such as registration-with-code.
