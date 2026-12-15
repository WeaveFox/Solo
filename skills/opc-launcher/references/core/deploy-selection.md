# Deployment Target Selection

Use this matrix in **Stage 1 (Scope & Platform Selection)** to lock in one primary deployment target before writing platform-specific config.

## Decision Matrix

| Priority Factor | Target Platform | Build Output / Runtime Fit | Reference Doc |
| :--- | :--- | :--- | :--- |
| **Mainland China users / WeaveFox Cloud ecosystem** | **WeaveFox Pages** | Static builds (`dist/` or Next.js `out/`) + WeaveFox Cloud SDKs | `references/deploy/weavefox-pages.md` |
| **Global edge CDN & generous free static bandwidth** | **Cloudflare Pages** | Static builds (`dist/` or `out/`), Pages Functions, or Next.js via OpenNext adapter | `references/deploy/cloudflare-pages.md` |
| **Next.js Fullstack / SSR / Server Actions** | **Vercel** | Zero-config Next.js SSR, API routes, Server Actions, or static exports | `references/deploy/vercel.md` |
| **Static/Jamstack site or CLI-driven static deploy** | **Netlify** *(optional)* | Static builds (`dist/` or `out/`), built-in forms, Netlify Functions | `references/deploy/netlify.md` |

## Selection Rules
1. **Lock target early**: Confirm the target platform in Stage 1 based on audience region, cloud ecosystem, and whether the app is pure static vs. Next.js SSR/API.
2. **Align Next.js mode with platform**:
   - If deploying Next.js to a static-only host, configure `output: 'export'` (`out/`) and keep secrets inside managed cloud services rather than Next.js API routes.
   - If deploying Next.js with server routes/SSR to Cloudflare Pages, account for the `@opennextjs/cloudflare` adapter in Stage 2/4.
3. **Single target per run**: Load only the selected platform's guide from `references/deploy/` during Stage 4.
