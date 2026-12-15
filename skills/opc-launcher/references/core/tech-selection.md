# Tech Selection (Stage 1)

Stage 1 locks **three coupled dimensions** before any application code is written. Decide each from the **user's stated needs** — audience region, required features, stack preference, ops budget — not from a preset preference.

## 1. Frontend stack

| Need signal | Stack / mode |
| :--- | :--- |
| Pure static content or tool site, fastest build & publish | Vite static (`dist/`) |
| Content site with SEO needs, no server-side logic | Next.js static export (`out/`) |
| SSR / API routes / Server Actions required | Next.js SSR — constrains the hosting target |

Framework modes, directory layout, and hard build rules: see `stack-baseline.md`.

## 2. Backend services

| Need signal | Backend |
| :--- | :--- |
| Accounts / database / storage / AI capabilities without owning backend infra | **WeaveFox Cloud (Plan A)** — read `references/cloud/weavefox/index.md` first |
| Edge worker logic on a non-WeaveFox host | Cloudflare / Vercel backend (Plan B hybrid) — `references/cloud/cloudflare.md` / `vercel.md`; both are placeholders — surface that limitation honestly instead of guessing capabilities |
| No backend needed | None (pure static) |

## 3. Hosting & publish target

| Need signal | Target |
| :--- | :--- |
| Mainland-China audience; values the fastest publish-and-access loop; pairs with the WeaveFox backend | **WeaveFox Pages** — `references/deploy/weavefox-pages.md` |
| Global edge CDN & generous free static bandwidth | **Cloudflare Pages** — `references/deploy/cloudflare-pages.md` |
| Next.js Fullstack / SSR / Server Actions required | **Vercel** — `references/deploy/vercel.md` |
| Static/Jamstack site or CLI-driven static deploy | **Netlify** *(optional)* — `references/deploy/netlify.md` |

## Selection Rules

1. **Requirements first**: read the user's actual needs before proposing anything — every row above maps a need signal, not a platform preference.
2. **Default when the user is silent**: if the user has stated no special requirements and no tech stack preference, default to the WeaveFox line — **WeaveFox Cloud (backend) + WeaveFox Pages (hosting)**, static-export frontend mode — a good fit for mainland-China users with the fastest release and access loop. State this rationale in one sentence and let the user override; never present it as the only option.
3. **Coupling rules**:
   - A static-only host forces Next.js `output: 'export'` (`out/`); keep secrets inside managed cloud services rather than Next.js API routes.
   - Next.js with server routes/SSR requires Vercel (zero-config) or Cloudflare Pages via the `@opennextjs/cloudflare` adapter (Stage 2/4).
   - The WeaveFox backend (Plan A) pairs best with WeaveFox Pages (app share domains + native cloud service integration).
4. **Single lock per run**: confirm all three dimensions in Stage 1, then load only the matching guides in later stages (`references/scenarios/` for the scenario, `references/deploy/` for the selected target).
