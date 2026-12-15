# Deploy target: Netlify

Deploy to Netlify: atomic production publishes, deploy previews for every branch/PR, and a generous free tier for static sites and JAMstack apps.

- Prerequisite: a Netlify account; authenticate once with `npx netlify-cli login`

## Workflow

```bash
# Link (or create) the site; netlify.toml is picked up automatically
npx netlify init

# Draft deploy (preview URL, does not touch production)
npx netlify deploy

# Production publish (atomic)
npx netlify deploy --prod
```

- Build configuration lives in `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = "dist"
```

- Build locally then deploy the prebuilt output: `npx netlify build` followed by `npx netlify deploy --prod --dir=dist`
- Unattended (CI): `netlify deploy --prod --auth "$NETLIFY_AUTH_TOKEN" --site "$NETLIFY_SITE_ID"`

## SPA fallback

Single-page apps need client-side routes to serve `index.html` — either a `_redirects` file at the output root:

```
/*    /index.html   200
```

or in `netlify.toml`:

```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## Environment variables

- Set in the dashboard (Site configuration → Environment variables) or from the CLI: `npx netlify env:set NAME value`
- Scope-aware: values can differ between builds, runtime, and post-processing contexts
- Never hardcode secrets in the repo

## Preview & rollback

- Every branch/PR gets an automatic deploy preview URL; `netlify deploy` (without `--prod`) creates a draft preview on demand
- Production publishes are atomic; rollback = publish a previous deploy from the dashboard (Deploys → a past deploy → Publish), no rebuild needed

## Combination with service plans

- This deploy target is orthogonal to any service plan: the frontend can call WeaveFox cloud services (`references/cloud/weavefox/index.md`) just as well as any Netlify/Vercel/Cloudflare-native services
- Netlify Functions / Edge Functions are the natural place for server-side glue when staying fully inside Netlify
