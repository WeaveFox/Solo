# Local Verification & Honest Delivery Rules

Never skip Stage 3 verification, and never claim a build or deployment succeeded without actual command output confirming it.

## Mandatory Local Checks (Stage 3)
Run these checks in order before touching deployment commands:

1. **Dependency & Type Check**
   - Install dependencies cleanly (`npm install` / `pnpm install`) with zero unresolved errors.
   - Run TypeScript check (`npx tsc --noEmit` or project `typecheck` script) when TypeScript is present.
2. **Production Build Check**
   - Run the exact production build command used by the target platform (`npm run build`).
   - Confirm exit code `0` and verify the expected output directory (`dist/`, `out/`, or `.next/`) exists.
   - Confirm the build completes without calling external business APIs or un-deployed services.
3. **Runtime & Route Smoke Test**
   - Start local preview/dev server (`npm run preview` / `npm run start` / `npm run dev`) and verify:
     - Home route and key pages render without runtime exceptions or blank screens.
     - Integrated cloud SDKs / API routes return expected responses (no uncaught `401`, `404`, `500`, or CORS errors).
   - Cloud functions with `execute: "users"` require a logged-in caller; verify them from the app with a real account, including at least one allowed action and one denied action (e.g. a normal user calling an admin route).
   - For row-level permission designs, verify with real data from at least two viewpoints: a guest/other user must see published rows and must not see private, pending, hidden, or removed rows.
4. **Secret Leak Scan**
   - Confirm no private keys or `.env` secrets were bundled into static client output (`dist/` or `out/`).

## Anti-Hallucination & Reporting Rules
- **No Unverified Claims**: Do not state "build passed", "verified", or "deployed" unless you executed the command in this session and observed a successful exit code or live URL.
- **Do Not Overclaim User-Gated Flows**: Report user-gated routes as verified only after a real-account check in the app.
- **Surface Failures Directly**: If a check or deployment fails, report the exact failing step and root error message, fix it, and re-verify.
- **Final Delivery Handoff**: Only declare completion after providing the verified live URL (or exact blocker if platform credentials are awaiting user input) plus any required production environment variables. Include plain-language next steps: admin entry, how to grant admin, and where to manage users/content when relevant.
