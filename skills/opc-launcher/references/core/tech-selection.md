# Tech Selection (Stage 1)

Stage 1 locks **three coupled dimensions** before any application code is written. Decide each from the **user's stated needs** — audience region, required features, stack preference, ops budget — not from a preset preference.

## 1. Frontend stack

| Need signal | Stack / mode |
| :--- | :--- |
| Pure static content or tool site, fastest build & publish | Vite static (`dist/`) |
| Content site with SEO needs, no server-side logic | Next.js static export (`out/`) |
| SSR / API routes / Server Actions required | Not supported on static hosting — use a static frontend and move privileged logic to agentbase cloud functions |

Read `stack-baseline.md` for framework modes, directory layout, and hard build rules.

## 2. Backend services

| Need signal | Backend |
| :--- | :--- |
| Accounts / database / storage / AI / payment capabilities without owning backend infra | **WeaveFox Cloud** — read `references/index.md` first |
| No backend needed | None (pure static) |

## 3. Hosting & publish target

All products deploy to **WeaveFox Pages** — `references/deploy.md`. It hosts the static frontend build; backend capabilities run on WeaveFox Cloud services.

## Selection Rules

1. **Requirements first**: read the user's actual needs before proposing anything — each row maps a need signal, not a platform preference. Translate these signals into plain product questions; never ask the user to choose frameworks, hosting, SSR, API routes, or deployment modes.
2. **Default when the user is silent**: if the user has stated no special requirements and no tech stack preference, default to the WeaveFox line — **WeaveFox Cloud (backend) + WeaveFox Pages (hosting)**, with a static frontend (Vite by default; Next.js static export when SEO is required). State this rationale in one sentence and let the user override.
3. **Coupling rules**:
   - Static hosting forces Next.js `output: 'export'` (`out/`); keep secrets inside managed cloud services rather than Next.js API routes.
   - Server-side logic lives in agentbase cloud functions, not in the frontend.
   - The WeaveFox backend pairs with WeaveFox Pages (app share domains + native cloud service integration).
4. **Single lock per run**: before locking the three dimensions, read `references/scenarios/index.md` and the matching scenario; after locking, load only `references/deploy.md`.
