# Project Binding (`launch.config.json`)

For standalone Solo projects, `launch.config.json` is the committed source of non-secret project identifiers. The schema below applies to this format.

## Project state

Inspect the target app root before setup or provisioning. An authorized host may maintain its own binding, such as `weavefox.json` with a top-level `publicId`. Use its documented workflow and preserve that format. Do not create a parallel file or migrate a project just because a host tool is installed. If both files exist, compare the target Pages IDs and workspace before writing. Resolve conflicts with the owner. Never assume an Appwrite project ID or VibePay project ID is the Pages `publicId`.

When the host offers `builder_apps` for a new app, persist its app creation `requestId` before submitting. Reuse the same request ID on retry, and use only the returned `publicId` for subsequent operations. Do not send host-only fields to the public OpenAPI.

For standalone projects, inspect `launch.config.json`:

- **Missing** → check the intended app directory and look up matching remote apps in the authorized workspace. Confirm ambiguous ownership or identity. Create a new app only when no intended app exists.
- **Backend present, empty hostings** → preserve services, products and function IDs. For an existing Agentbase project, [recover its Pages binding](#recover-the-pages-binding) before any writes. For an independent backend, resolve the Pages app as above and append its binding.
- **Present with valid `hostings[]` and `backends[]`** → existing project: reuse the bound app / backend / functions and continue iterating or deploying new versions. Never create a duplicate app.
- **Present but incomplete or invalid** → stop and repair the file or report the problem; do not treat the project as new.
- **Present but inaccessible with the current credentials** → report the permission issue; do not create a new app.

Because the file is committed, another machine or a new session can detect an existing project and continue from it instead of provisioning a new one.

## Recover the Pages binding

1. List candidate Pages apps in the authorized workspace, including renamed apps. For each candidate, [read connection info](../agentbase/overview.md#read-connection-info) with `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project` or the equivalent read-only tool. Never use provisioning (`PUT`) for lookup.
2. Only when exactly one app matches the saved Agentbase `config.projectId`, append a `weavefox-pages` entry to `hostings[]` with that app's `config.publicId` as shown in the [schema](#schema). A matching name alone is insufficient.
3. If the project ID is missing, access prevents verification, or there is no unique match, pause binding and deployment. Resolve the target with the owner and recheck. Do not create a replacement app or overwrite the backend.

## Schema

```json
{
  "schemaVersion": 1,
  "project": "indie-showcase",
  "hostings": [
    {
      "provider": "weavefox-pages",
      "config": { "publicId": "indie-showcase" }
    }
  ],
  "backends": [
    {
      "provider": "weavefox-cloud",
      "capabilities": ["auth", "database", "functions"],
      "config": {
        "endpoint": "https://...",
        "projectId": "...",
        "databaseId": "...",
        "functions": { "api": "..." }
      }
    }
  ]
}
```

## Fields

| Field | Description |
|---|---|
| `schemaVersion` | Format version; incremented only for incompatible format changes |
| `project` | Project identifier, also used as the default app name |
| `hostings[]` | Hosting targets; each entry has `provider` and `config` |
| `backends[]` | Backend instances; each entry has `provider`, `capabilities`, and `config` |
| `provider` | Provider slug defined by its reference doc (default: `weavefox-pages` / `weavefox-cloud`; community providers under `references/community/`) |
| `capabilities` | Non-empty list of capabilities served by the backend (`auth`, `database`, `functions`, `storage`, ...) |
| `config` | Provider-specific non-secret fields; the provider's reference doc defines the keys |

## Rules

- The setup / provisioning flow writes this file; bindings are not hand-edited.
- It is the single source of truth for project identifiers: do not mirror them into `VITE_*` / `NEXT_PUBLIC_*` environment variables or `.env.local`.
- Secrets never go in this file; management keys and tokens stay in environment variables.
- Frontend and deployment consume this file directly. Changing a binding requires re-running setup / provisioning and rebuilding or redeploying. The agent decides how binding values are passed to provider APIs or CLIs.
- Adding a hosting or backend appends an array entry; existing fields remain unchanged.
- One backend may serve several capabilities. A capability appears in at most one backend entry.
- Function bindings in a backend's `config.functions` map: keys match function names in `src/functions/<name>/` and values are deployed `functionId`s. Same-name redeploys keep the id; adding, renaming, or deleting a function updates this map.
- When `hostings` has one entry, deploy against it directly. With multiple entries, select one by `provider` or an explicit option.
- Provider-specific native config files (for example `wrangler.toml`, `vercel.json`) remain separate and are not replaced by this file.
