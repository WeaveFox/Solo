# Plan B (placeholder): Cloudflare services

> **This file is a placeholder awaiting community contribution.**

Elements to fill in:

1. Credential model: Cloudflare API Token / Workers account, acquisition and scope conventions
2. Service list: Workers (compute), KV / R2 (storage), D1 (database), Durable Objects — enablement and call shape per item
3. Call flow: wrangler CLI and REST channels, bindings semantics
4. Error semantics: 429 / 403 / quotas mapped onto this skill's common error table
5. Quota semantics: free/paid tier limits excerpt

Combination with this skill: the frontend artifact can be deployed to WeaveFox Pages (see `references/deploy/weavefox-pages.md`) while the backend uses Cloudflare services — a **hybrid** shape (all-in-one fullstack inside a single provider is not this skill's recommended path; services and deployment stay composable).
