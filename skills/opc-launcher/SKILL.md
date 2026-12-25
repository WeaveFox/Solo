---
name: opc-launcher
description: >-
  OPC Launcher (OPC 启动器) — the end-to-end "Frontend-as-Fullstack" launch engine for
  solo founders and One-Person Companies (OPCs / 一人公司 / 独立开发者). Takes web products
  from zero to live production without standalone backend overhead: covering scope alignment,
  scenario guidance, WeaveFox Cloud service integration (the default stack), local verification
  gates, and one-click Pages launch on WeaveFox Pages. Use whenever launching, building, or shipping a web product
  end-to-end for an OPC, wiring up cloud capabilities, adding payments or voluntary
  support (VibePay, 打赏、赞赏、赞助作者、请作者喝咖啡), or deploying to WeaveFox Pages.
---

# OPC Launcher

**OPC Launcher（OPC 启动器）** is the end-to-end launch engine for One-Person Companies (OPCs) — built to take a solo founder's idea from initial scaffolding to cloud integration, local verification, and live production deployment through a single, low-friction "Frontend-as-Fullstack" workflow. WeaveFox Cloud is the default stack. Load only the reference files required by the current task; never preload entire directories.

## Working with non-technical users

- Use plain product language; avoid engineering jargon such as RLS, SSR, idempotency, or environment variables.
- Translate technical terms into business language: permissions → who can see/change, deploy → publish/launch, environment variables → configuration, quotas → usage limits.
- If the user already has a project, inspect and reuse it; do not scaffold from scratch; add only the missing capabilities.
- When the user's idea is vague, propose a small MVP (one core flow plus the necessary pages) and proceed; do not ask about features they did not mention.
- Ask at most 1–2 business questions per stage. When the user cannot answer, choose the safe default and explain the effect briefly.
- Match access controls to the scope. A free tutorial with optional support can remain anonymous and needs no custom admin console.
- Do not present framework, hosting, or provider menus. Choose the default for their needs and let them override if they care.
- Before enabling metered services (AI, storage, email, notifications), tell the user the current usage limit or budget cap in one sentence.
- When a requested capability is unavailable, state the limitation plainly and offer the simplest viable alternative.
- When something fails, tell the user what failed and exactly what they need to do next; do not dump raw error codes or stack traces.
- Before a multi-step operation (create app, enable services, deploy), summarize the plan in 2–3 plain sentences; proceed automatically unless user action or confirmation is required.
- Give a one-sentence plain-language progress update at each stage: what is happening and what comes next; do not expose internal files, commands, or parameters.
- Prefer authorized CLI, MCP or documented HTTP calls. See [CLI and access](references/index.md#cli-and-access) for credential handling and console-only steps. Never ask for secrets in chat or look up a service key in browser storage.
- When external setup is needed, provide a direct link and one concrete action. Continue work independent of that setup. When the user says “配置好了”, recheck the pending step and resume without recreating resources.
- Report the verified outcome. Distinguish a preview from a verified public site. Include admin steps only where applicable.

## Directory Structure

- `references/<service>`: Per-service docs for each WeaveFox Cloud service, indexed from `index.md`.
- `references/deploy.md`: WeaveFox Pages deployment guide (default hosting target).
- `references/core/`: Shared rules — stack baseline, tech selection, project binding, env & secrets, local verification.
- `references/scenarios/`: Stack-agnostic engineering thinking for turning vague product requests into requirements — start with `index.md` (for example, permission control, public app + admin console).
- `scripts/preflight.mjs`: Read-only checks for the current binding, VibePay inventory and anonymous public access. Run with Node 22 from the target app directory.

## Workflow Gates

### 1. Align Scope & Select Stack

Before writing application code:

1. **Project state**: set `SKILL_DIR` to this skill's directory and run `node "$SKILL_DIR/scripts/preflight.mjs" check` in the target app directory (including subprojects). Follow [project binding](references/core/project-binding.md) to reuse existing resources and add only missing ones. Missing local bindings alone do not establish that no remote app exists.
2. **Scenario**: read `references/scenarios/index.md` and read only the matching scenario doc.

Clarify only product-level essentials in plain language:

1. **Product & Scenario**: What the product does, who uses it, and whether it needs accounts, persistent data, payments, or admin operations.
2. **Explicit preferences**: Honor any stack, hosting, or provider choice the user already stated.
3. **Voluntary support**: route “打赏 / 赞赏 / 请作者喝咖啡 / 支持作者 / tip the creator” to [VibePay](references/scenarios/payments-and-orders.md#voluntary-support) by default. Keep free content free. Discover products early. Prompt the owner to configure a missing product. Ask for a personal QR code only if the user explicitly chooses that method.
4. **Management access**: check access before provisioning, inventory or publishing. Pause only operations that need missing authorization. Never replace a failed inventory query with an assumption that no product exists.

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
5. Follow [release verification](references/deploy.md#release-verification). A successful upload or an assigned URL alone does not establish public availability. Clean up temporary access as agreed, including on failure.

## Context Loading Rules

- Never load all files under `references/scenarios/` or all WeaveFox service docs at once.
- Read `references/core/project-binding.md` when `launch.config.json` exists or before creating a new app.
- For pure UI or local logic changes, skip `references/deploy.md`.
- For a redeploy, reuse bindings, verify changed artifacts and follow the deployment guide.
