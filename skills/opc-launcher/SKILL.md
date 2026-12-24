---
name: opc-launcher
description: >-
  OPC Launcher (OPC 启动器) — the end-to-end "Frontend-as-Fullstack" launch engine for
  solo founders and One-Person Companies (OPCs / 一人公司 / 独立开发者). Takes web products
  from zero to live production without standalone backend overhead: covering scope alignment,
  scenario guidance, WeaveFox Cloud service integration (the default stack), local verification
  gates, and one-click Pages launch on WeaveFox Pages. Use whenever launching, building, or shipping a web product
  end-to-end for an OPC, wiring up cloud capabilities, or deploying to Pages/hosting.
---

# OPC Launcher

**OPC Launcher（OPC 启动器）** is the end-to-end launch engine for One-Person Companies (OPCs) — built to take a solo founder's idea from initial scaffolding to cloud integration, local verification, and live production deployment through a single, low-friction "Frontend-as-Fullstack" workflow. WeaveFox Cloud is the default stack. Load only the reference files required by the current task; never preload entire directories.

## Working with non-technical users

- Use plain product language; avoid engineering jargon such as RLS, SSR, idempotency, or environment variables.
- Translate technical terms into business language: permissions → who can see/change, deploy → publish/launch, environment variables → configuration, quotas → usage limits.
- If the user already has a project, inspect and reuse it; do not scaffold from scratch; add only the missing capabilities.
- When the user's idea is vague, propose a small MVP (one core flow plus the necessary pages) and proceed; do not ask about features they did not mention.
- Ask at most 1–2 business questions per stage. When the user cannot answer, choose the safe default and explain the effect briefly.
- Do not ask whether they need obvious basics (permissions, admin console, user management); include the safe baseline and mention it.
- Do not present framework, hosting, or provider menus. Choose the default for their needs and let them override if they care.
- Before enabling metered services (AI, storage, email, notifications), tell the user the current usage limit or budget cap in one sentence.
- When a requested capability is unavailable, state the limitation plainly and offer the simplest viable alternative.
- When something fails, tell the user what failed and exactly what they need to do next; do not dump raw error codes or stack traces.
- Before a multi-step operation (create app, enable services, deploy), summarize the plan in 2–3 plain sentences; proceed automatically unless user action or confirmation is required.
- Give a one-sentence plain-language progress update at each stage: what is happening and what comes next; do not expose internal files, commands, or parameters.
- For management operations, read the management key from the `WEAVEFOX_MANAGEMENT_KEY` environment variable. If it is missing, tell the user in one step: open `https://www.weavefox.cn/open` → API Keys, create a key, copy it, and paste it back in the conversation. Use it only for the current session; never write it into the project or commit it. A missing management key is never worked around: do not ask the user for the internal IDs (product, tier, app, function) or raw API output the key would have looked up, and do not switch to another endpoint to avoid it — ask for the key and wait.
- When external setup is required (app creation, secret), give one concrete action and link, then wait for the user.
- Finish with the live URL and plain-language next steps: admin entry, how to grant admin, and where to manage users/content.

## Directory Structure

- `references/<service>`: Per-service docs for each WeaveFox Cloud service, indexed from `index.md`.
- `references/deploy.md`: WeaveFox Pages deployment guide (default hosting target).
- `references/core/`: Shared rules — stack baseline, tech selection, project binding, env & secrets, local verification.
- `references/scenarios/`: Stack-agnostic engineering thinking for turning vague product requests into requirements — start with `index.md` (for example, permission control, public app + admin console).
- `scripts/`: Helper scripts for environment checks and project scaffolding.

## Workflow Gates

### 1. Align Scope & Select Stack

Before writing application code:

1. **Project state**: check `launch.config.json` in the project root. If present, read `references/core/project-binding.md` and reuse the bound app / backend / functions; continue iterating instead of creating a new app. If missing, treat the project as new.
2. **Scenario**: read `references/scenarios/index.md` and read only the matching scenario doc.

Clarify only product-level essentials in plain language:

1. **Product & Scenario**: What the product does, who uses it, and whether it needs accounts, persistent data, payments, or admin operations.
2. **Explicit preferences**: Honor any stack, hosting, or provider choice the user already stated.
3. **Management key (when needed)**: If the build will create an app, enable cloud services, look up platform resources by name (for example Vibe Pay products and tiers), or deploy, check `WEAVEFOX_MANAGEMENT_KEY` now. If it is missing, request it in one step (`https://www.weavefox.cn/open` → API Keys) and wait for the user before writing application code; never ask the user to look up those IDs by hand instead.

Do not ask the user to choose frameworks, hosting, databases, or deployment modes. Use `references/core/tech-selection.md` to infer the stack from their needs; default to **WeaveFox Cloud + WeaveFox Pages** with a static frontend (Vite by default; Next.js static export when SEO is required). State the choice in one sentence and let them override.

Read `references/core/stack-baseline.md` for the framework mode decision (Vite static vs. Next.js static export).

### 2. Build & Integrate Cloud Services

1. Scaffold the project per `references/core/stack-baseline.md` (framework mode, directory layout, build-time red lines) and `references/core/env-and-secrets.md` (env naming & `.env.example` hygiene).
2. For a new project, write the generated project binding to `launch.config.json` per `references/core/project-binding.md` after app / service provisioning; for an existing project, reuse the existing binding. Frontend and scripts read it directly.
3. For any backend or cloud-service work, read `references/index.md` first to find the relevant service, then read only the needed service documentation:

- For a single-doc service, read only that `references/<service>` doc.
- For a multi-doc service, read its `overview.md` first, then read only the specific setup, update, or troubleshooting document needed.

4. Keep environment variable names consistent across local and target environments, and never hardcode secrets.

### 3. Verify Locally

1. Run the mandatory checklist in `references/core/verification-rules.md` in order: dependency & type check → production build → runtime/route smoke test → secret leak scan.
2. Diagnose and fix actual build, runtime, or configuration errors directly rather than guessing.
3. Do not report verification as passed until real command results have been observed.

### 4. Deploy to Pages / Hosting

1. Run the pre-deploy sync checklist in `references/core/env-and-secrets.md` (§3): `.env.example` ↔ code ↔ platform env values aligned, and no secrets in the static build output.
2. Read the deployment guide: `references/deploy.md` (WeaveFox Pages).
3. Configure required environment variables, build commands, and output settings for the Pages/hosting target.
4. Execute the deployment workflow and report the live URL or exact blocking error from real command output.
5. Hand off in plain language: live URL, admin entry (if applicable), how to grant admin, and where to manage users/content.

## Context Loading Rules

- Never load all files under `references/scenarios/` or all WeaveFox service docs at once.
- Read `references/core/project-binding.md` when `launch.config.json` exists or before creating a new app.
- For pure UI or local logic changes, skip `references/deploy.md`.
- For re-deploying an existing app, jump straight to **4. Deploy to Pages / Hosting** and read only the matching deployment guide.
