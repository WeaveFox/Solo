# Deploy target: Cloudflare Pages

Deploy static sites to Cloudflare's edge network. Free tier is generous, edge caching is built in, and Pages integrates natively with Workers / Functions when you need server-side logic.

- Prerequisite: a Cloudflare account; authenticate once with `npx wrangler login`

## Workflow

```bash
# Direct upload of a prebuilt directory (no Git connection needed)
npx wrangler pages deploy dist --project-name=my-app
#   first deploy creates the project; the default branch deploys to PRODUCTION,
#   any other --branch value deploys a PREVIEW

# Local development with Functions binding
npx wrangler pages dev dist
```

- Git integration (alternative): connect the repo in the dashboard (Workers & Pages → Create → Pages → Connect to Git) and set the build command + output directory there; every push builds and deploys automatically
- Build configuration can live in `wrangler.toml` (`name`, `pages_build_output_dir = "dist"`), which `wrangler pages deploy` picks up without flags

## SPA fallback

Single-page apps need client-side routes to serve `index.html`:

```toml
# wrangler.toml
[pages]
not_found_handling = "single-page-application"
```

or a plain-text `_redirects` file at the output root (`/* /index.html 200`).

## Environment variables

- Set in the dashboard (Pages project → Settings → Variables and Secrets), per environment (Production / Preview)
- Functions secrets can also be managed from the CLI: `npx wrangler pages secret put NAME`
- Never hardcode secrets in the repo

## Preview & rollback

- Every deploy gets a preview URL (`<hash>.<project>.pages.dev`); production serves `<project>.pages.dev` (custom domains attach in the dashboard)
- Rollback: dashboard (Deployments → Rollback) or `npx wrangler pages deployment rollback <deployment-id>` — instant, atomic

## Combination with service plans

- This deploy target is orthogonal to any service plan: the frontend can call WeaveFox cloud services (`references/cloud/weavefox/index.md`) just as well as Cloudflare-native services (`references/cloud/cloudflare.md`)
- Pages Functions / Workers are the natural place for server-side glue when staying fully inside Cloudflare
