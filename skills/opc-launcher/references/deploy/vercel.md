# Deploy target: Vercel

Deploy to Vercel's global platform: zero-config for popular frameworks (Next.js / React / Vite), a preview URL for every deployment, and instant rollback. Static exports and framework apps both work.

- Prerequisite: a Vercel account; authenticate once with `npx vercel login` (or use `VERCEL_TOKEN` in CI)

## Workflow

```bash
# Static site / framework app (auto-detected: Next.js zero-config, Vite reads dist via preset)
npx vercel              # links the project (first run) and deploys a PREVIEW with a URL
npx vercel --prod       # promote to production

# Fully unattended (CI): provision a token in the dashboard, then
npx vercel --prod --token "$VERCEL_TOKEN" --yes
```

- Framework detection: Next.js, Vite, CRA, SvelteKit, etc. are auto-detected with sane defaults; a static export only needs the output directory set (`Output Directory` in the dashboard, or `"outputDirectory": "dist"` in `vercel.json`)
- Keep build output as the artifact of record: never commit `node_modules` or source-built intermediates

## SPA fallback

Single-page apps need client-side routes to serve `index.html`:

```json
// vercel.json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

(Framework presets like Next.js handle routing themselves; only add this for plain static exports.)

## Environment variables

- Set in the dashboard (Project → Settings → Environment Variables) per environment (Production / Preview / Development)
- Pull them into local development with `npx vercel env pull .env.local`
- Never hardcode secrets in the repo; reference them as `process.env.X` at build/runtime

## Preview & rollback

- Every CLI deploy and every push to a non-production branch gets a unique preview URL; production deploys promote through `--prod`
- Rollback: **Instant Rollback** in the dashboard (Project → Deployments), or `npx vercel rollback <deployment-url>` — atomic, seconds to complete

## Combination with service plans

- This deploy target is orthogonal to any service plan: the frontend can call WeaveFox cloud services (`references/cloud/weavefox/index.md`) just as well as Cloudflare/Vercel-native services (`references/cloud/cloudflare.md`, `references/cloud/vercel.md`)
- Mind regional reach and free-tier limits when the target audience is domestic (see the platform selection rules in `SKILL.md` gate 1)
