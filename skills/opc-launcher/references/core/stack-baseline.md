# Stack Baseline (Frontend-as-Fullstack)

## Core Architecture Principle
- **Frontend-as-Fullstack**: Do not build standalone traditional backend servers (no separate Express/Fastify/Django/Go API processes to deploy or maintain).
- **Single Repository**: Frontend and cloud-function code live in one repo; the frontend ships to one hosting target while backend capabilities run on managed cloud services.
- **Delegate Backend Capabilities**: Offload database, auth, object storage, AI inference, and notifications to WeaveFox Cloud services via SDKs or cloud functions.

## Framework Selection (Clean Binary Choice)

### 1. Default: Vite + React 19 (No SEO Required)
- **Use for**: SaaS dashboards, internal tools, calculators, interactive web apps, and BaaS-backed products where search engine indexing of dynamic pages is not the acquisition channel.
- **Build output**: Pure static `dist/` directory. Zero server runtime required; deploys cleanly to WeaveFox Pages.
- **Do not** attempt DIY partial-route prerendering hacks on top of Vite.

### 2. SEO-Required Sites: Next.js
- **Use for**: Landing pages, marketing sites, blogs, documentation, and content-driven acquisition products.
- **Static Export (`output: 'export'`)**: Generates a pure static `out/` directory (`npm run build`). Use this for all Next.js sites. Deploys to WeaveFox Pages identically to Vite's `dist/`. Server-side logic belongs in agentbase cloud functions.

## Hard Build & Runtime Rules
1. **Zero Data Fetching During Build**: Never call un-deployed backend services, live databases, or external business APIs inside `vite build` or `next build`. The build step must only compile TypeScript and bundle static assets. All business data fetching runs at runtime in the browser or inside cloud functions.
2. **Stateless Cloud Functions**: When writing cloud functions, keep them stateless. Avoid local filesystem writes (`fs`), native C++ Node addons, or in-memory state across requests.
3. **TypeScript by Default**: Enforce strict typing to catch SDK payload mismatches before deployment.

## Standard Directory Layout
```text
├── public/                 # Static assets (favicon, robots.txt, images)
├── src/
│   ├── components/         # Reusable UI components
│   ├── pages/ (or app/)    # Views & thin API/server routes
│   ├── lib/                # Cloud SDK clients, API wrappers, shared utils
│   └── types/              # TypeScript interfaces
├── .env.example            # Committed template of required env keys (no real secrets)
├── package.json
└── README.md
```
