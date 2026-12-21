# Environment Variables & Secrets Hygiene

Misconfigured or leaked environment variables are the #1 cause of broken production builds and security incidents. Enforce these rules on every project.

## 1. Strict Client vs. Server Isolation
- **Browser-exposed variables** (bundled into client JS; visible to anyone):
  - Vite: must start with `VITE_` (e.g., `VITE_WEAVEFOX_APP_ID`)
  - Next.js: must start with `NEXT_PUBLIC_`
- **Project binding identifiers** (`publicId`, agentbase `endpoint` / `projectId` / `databaseId`, function IDs) live in `launch.config.json` — [project-binding.md](project-binding.md). Do not mirror them as `VITE_*` / `NEXT_PUBLIC_*` env vars or `.env.local`.
- **Server-only secrets** (private API keys, webhook signing secrets, admin tokens):
  - **NEVER** prefix with `VITE_` or `NEXT_PUBLIC_`.
  - Access only inside Agentbase cloud functions.
  - If an app is pure static (`dist/` or `out/`) and needs a secret key, do not put the secret in frontend env vars—route that call through an Agentbase cloud function on WeaveFox Cloud, where `WEAVEFOX_API_KEY` is injected.

## 2. Repository & File Rules
1. **Never hardcode secrets** in source files, config files, or client bundles.
2. **Gitignore local env files**: Ensure `.env`, `.env.local`, and `.env.*.local` are in `.gitignore`.
3. **Maintain `.env.example`**: Whenever a new environment variable is referenced in code, add its key with a placeholder comment to `.env.example` immediately. Only list keys actually read from the environment; project bindings belong in `launch.config.json`.

## 3. Pre-Deploy Sync Checklist
Before running Stage 4 deployment:
- [ ] Compare `.env.example` against local `.env`—confirm zero undocumented variables exist in code.
- [ ] Confirm all required production values are set in the target hosting platform (Preview & Production environments).
- [ ] Verify no private keys appear in built static assets (`dist/` or `out/`).
