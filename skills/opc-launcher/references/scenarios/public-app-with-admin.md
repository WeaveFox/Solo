# Scenario: Public product with an admin console

## What the user says

- "I want to build a tool for users."
- "People sign up, use it, and I manage the content."
- "I just need the user-facing pages."
- "I'll handle operations myself."

Many founders describe only the public product and forget that someone has to run it: manage users, review or remove content, publish or unpublish items, and fix mistakes. The admin console is part of the product, not an optional extra.

## What this really is

Two different audiences and two different permission levels:

- **End users**: sign up, use the product, manage only their own data.
- **Operators / admins**: manage users, content, and system settings.

An admin console is not just another page in the public navigation. It is a privileged surface with its own access checks, workflows, and safeguards. Assume it is needed unless the product has no accounts and no data to operate.

## Baseline capabilities

Do not ask the user whether these are needed; include them by default:

- **User management**: list users, search users, grant or revoke admin rights, enable or disable accounts.
- **Admin safety**: the first account/creator starts as admin; at least one admin always exists; an admin cannot remove the last admin or lock themselves out.
- **Content management**: list items, view details, edit, publish / unpublish, hide / remove.
- **Content state**: items have clear states (published, hidden, removed; add draft only when content is prepared before publishing) instead of being deleted outright.
- **Sensitive action record**: keep a simple record of admin actions such as role changes, account disabling, publish/unpublish, and deletions.
- **Separate admin entry**: admin pages are not linked from the public navigation and every admin action is checked on the backend.

## Questions to confirm in plain language

Ask only what the user actually knows:

- Who runs the product day to day: only you, or a team? Should there be different admin levels?
- What do they need to manage: users, content, orders, reports, announcements? Which changes need approval before going live?
- Should admins be able to see private user data? What data are they allowed to see?
- What happens when an admin makes a mistake: should destructive actions require confirmation, rollback, or review?

If the user has no answer, start with one admin role, explicit grant/revoke, disable instead of delete, and confirmation for destructive actions.

## What the agent should default to

- Every account is a normal user by default; the first account/creator starts as admin, and admin rights for others come only from an explicit grant.
- Check admin permission on the backend for every admin page and action; hiding the admin menu is not security.
- Support granting and revoking admin rights from the console, with immediate effect.
- Never allow removing or disabling the last active admin.
- Disable accounts instead of deleting them; keep the account history.
- Use published / hidden / removed states for content; publish and unpublish are reversible.
- Require confirmation for destructive actions and keep a simple record of them.
- Provide search and pagination when user and content lists grow.
- A revoked admin loses access immediately.

## Common traps

- Building only the public UI and having no way to manage users or content.
- Hardcoding one admin account or asking the founder to edit the database directly.
- Protecting admin pages only by hiding the route in the frontend.
- Sharing one admin account among the whole team.
- Letting admins delete content permanently when hiding or unpublishing is enough.
- No way to grant or revoke admin rights; the only admin is the founder forever.
- Letting an admin disable or demote the last admin and lock everyone out.
- Showing all user data to every admin with no record of admin actions.
- Admin lists that cannot search or paginate once data grows.

## Minimum conceptual model

- **Accounts**: every user has an identity and an active/disabled state.
- **Roles**: normal user by default; the first account/creator starts as admin; admin is granted and revoked explicitly; optional additional operator roles.
- **Admin area**: separate pages and backend permission checks for every action.
- **Content states**: published → hidden / removed, with reversible transitions.
- **Sensitive action record**: actor, action, target, and time for sensitive operations.
- **Safeguards**: last-admin protection, confirmation for destructive actions, disable instead of delete.

## Done when

- A normal user cannot access admin pages or call admin actions directly.
- The first account/creator can enter the admin console; the admin can list, search, grant, and revoke admin rights, and the change takes effect immediately.
- The system prevents removing or disabling the last active admin.
- Disabled users cannot sign in or use the product.
- Admins can publish, unpublish, hide, and remove content with clear states.
- Destructive actions require confirmation and are recorded.
- User and content lists support search and pagination when they grow.
- The admin console is reachable only through its own entry with backend permission checks.
