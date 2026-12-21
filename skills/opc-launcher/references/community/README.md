# Community services

Community provider docs extend the default WeaveFox stack. Each provider has one document at `references/community/<provider>.md`.

## What a provider document defines

- Provider slug used in `launch.config.json` under `hostings[]` or `backends[]`
- Required `config` fields (non-secret identifiers only)
- Required environment variable names for setup / deploy (secret names only, never values)
- Setup, deploy, and verification steps
- Provider-specific native config files (for example `wrangler.toml`, `vercel.json`, GitHub Actions)

## Rules

- Keep the `launch.config.json` top-level schema unchanged; provider-specific fields belong inside that provider's `config`.
- For backend providers, list the capabilities they serve (`auth`, `database`, `functions`, `storage`, ...).
- Load only the provider document needed for the current task.
