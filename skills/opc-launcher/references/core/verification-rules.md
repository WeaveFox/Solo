# Local Verification & Honest Delivery Rules

Never skip Stage 3 verification, and never claim a build or deployment succeeded without actual command output confirming it.

## Mandatory Local Checks (Stage 3)
Before publishing, run the checks below on the release candidate. Verify backend changes before building the final frontend with its returned IDs. For static HTML with no build step, verify the actual files to be published.

1. **Dependency & Type Check**
   - If the project has dependencies, use its existing package manager and lockfile. Resolve installation errors before building.
   - Run TypeScript check (`npx tsc --noEmit` or project `typecheck` script) when TypeScript is present.
2. **Production Build Check**
   - When a build is required, run the project's production build command. Confirm exit code `0` and verify the configured static output (for example `dist/` or `out/`) contains the entry page and referenced assets.
   - Confirm the build completes without calling external business APIs or un-deployed services.
3. **Runtime & Route Smoke Test**
   - Serve the actual static output over local HTTP without relying on a dev proxy and verify:
     - Home route and key pages render without runtime exceptions or blank screens.
     - Integrated cloud SDKs / API routes return expected responses (no uncaught `401`, `404`, `500`, or CORS errors).
   - Cloud functions with `execute: "users"` require a logged-in caller; verify them from the app with a real account, including at least one allowed action and one denied action (e.g. a normal user calling an admin route).
   - For row-level permission designs, verify with real data from at least two viewpoints: a guest/other user must see published rows and must not see private, pending, hidden, or removed rows.
4. **Secret Leak Scan**
   - Check the final archive or publish directory for credentials, `.env` files, server-only code and merchant configuration URLs. Report paths only, never matched secrets.

## Anti-Hallucination & Reporting Rules
- **No Unverified Claims**: Do not state "build passed", "verified", or "deployed" unless you executed the command in this session and observed a successful exit code or live URL.
- **Do Not Overclaim User-Gated Flows**: Report user-gated routes as verified only after a real-account check in the app.
- **Surface Failures Directly**: If a check or deployment fails, report the exact failing step and root error message, fix it, and re-verify.
- **Final delivery**: Follow [release verification](../deploy.md#release-verification). Distinguish local, uploaded and publicly accessible states. Include only relevant next steps and configuration names. Never include secret values.
