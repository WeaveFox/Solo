---
name: opc-launcher
description: >-
  OPC Launcher (OPC 启动器) — the end-to-end "Frontend-as-Fullstack" launch engine for
  solo founders and One-Person Companies (OPCs / 一人公司 / 独立开发者). Takes web products
  from zero to live production without standalone backend overhead: covering scope alignment,
  scenario blueprints, cloud service integration (WeaveFox Cloud), local verification gates,
  and one-click Pages/hosting launch across WeaveFox Cloud, Cloudflare, Vercel, and Netlify.
  Use whenever launching, building, or shipping a web product end-to-end for an OPC, wiring up
  cloud capabilities, or deploying to Pages/hosting.
---

# OPC Launcher

**OPC Launcher（OPC 启动器）** is the end-to-end launch engine for One-Person Companies (OPCs) — built to take a solo founder's idea from initial scaffolding to cloud integration, local verification, and live production deployment through a single, low-friction "Frontend-as-Fullstack" workflow. Load only the reference files required by the current task; never preload entire directories.

## Directory Structure

- `references/core/`: Shared rules, four files — `stack-baseline.md` (frontend-as-fullstack stack modes + hard build rules), `tech-selection.md` (Stage 1 tech selection: frontend stack, backend services, hosting target), `env-and-secrets.md` (client/server env isolation & hygiene), `verification-rules.md` (Stage 3 mandatory local checks).
- `references/scenarios/`: Scenario-specific best practices (for example: landing/tool sites, SaaS/membership, content/directory).
- `references/cloud/weavefox/`: WeaveFox Cloud documentation for 20+ services (Plan A). Start with `references/cloud/weavefox/index.md`, then read either a single `<service>.md` file or files inside `<service>/` (e.g. `overview.md`, `functions.md`, `auth.md`).
- `references/cloud/cloudflare.md` / `vercel.md`: Plan B backend services on Cloudflare/Vercel (single-doc; currently placeholders — outline only).
- `references/deploy/`: Pages and hosting deployment guides for target platforms.
- `scripts/`: Deterministic helper scripts for environment checks and project scaffolding.

## Workflow Gates

### 1. Align Scope & Select Stack

Before writing application code, clarify or confirm the essentials concisely:

1. **Product & Scenario**: Core features, target users, and whether accounts, persistent storage, or payments are required.
2. **Tech Selection**: Apply `references/core/tech-selection.md` to lock three dimensions from the user's stated needs — frontend stack (framework & mode; hard rules in `stack-baseline.md`), backend services (Plan A WeaveFox Cloud / Plan B Cloudflare-Vercel / none), and hosting target (WeaveFox Pages / Cloudflare Pages / Vercel / Netlify). Honor an explicit user choice immediately; if the user states no special requirements and no stack preference, the default is the WeaveFox line (see the doc's default rule) — state the rationale in one sentence and let the user override.

Read `references/core/stack-baseline.md` for the framework mode decision (Vite static vs. Next.js export/SSR), then read **only the single matching file** under `references/scenarios/` for the chosen scenario.

### 2. Build & Integrate Cloud Services

1. Scaffold the project per `references/core/stack-baseline.md` (framework mode, directory layout, build-time red lines) and `references/core/env-and-secrets.md` (env naming & `.env.example` hygiene).
2. When a feature requires cloud services (database, auth, storage, AI, queues, etc.):

- On WeaveFox Cloud, read `references/cloud/weavefox/index.md` first to find the exact service entry.
- For a single-doc service, read only that `<service>.md`.
- For a multi-doc service, read `overview.md` first, then read only the specific setup or troubleshooting document needed.
- On Cloudflare/Vercel backend services (Plan B hybrid: frontend deploys to any Pages target + backend on that platform), read `references/cloud/cloudflare.md` or `vercel.md`; both are placeholders — surface that limitation honestly instead of guessing capabilities.

3. Keep environment variable names consistent across local and target environments, and never hardcode secrets.

### 3. Verify Locally

1. Run the mandatory checklist in `references/core/verification-rules.md` in order: dependency & type check → production build → runtime/route smoke test → secret leak scan.
2. Diagnose and fix actual build, runtime, or configuration errors directly rather than guessing.
3. Do not report verification as passed until real command results have been observed.

### 4. Deploy to Pages / Hosting

1. Run the pre-deploy sync checklist in `references/core/env-and-secrets.md` (§3): `.env.example` ↔ code ↔ platform env values aligned, and no secrets in the static build output.
2. Read **only the deployment guide** for the selected target platform under `references/deploy/`.
3. Configure required environment variables, build commands, and output settings for the Pages/hosting target.
4. Execute the deployment workflow and report the live URL or exact blocking error from real command output.

## Context Loading Rules

- Never load all files under `references/scenarios/`, `references/cloud/weavefox/`, or `references/deploy/` at once.
- For pure UI or local logic changes, skip `references/deploy/`.
- For re-deploying an existing app, jump straight to **4. Deploy to Pages / Hosting** and read only the matching deployment guide.
