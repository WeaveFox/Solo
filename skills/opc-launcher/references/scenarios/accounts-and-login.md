# Scenario: Accounts and login

## What the user says

- "Add a login."
- "Users should sign up before using it."
- "Only registered users can use the product."

Non-technical founders usually only think about the login form. The product decision is who can have an account and how accounts are managed; the login mechanism itself is handled by the account service.

## What this really is

This scenario is about account policy and lifecycle, not building authentication internals:

- Who can create an account: anyone, invited people, or admin-created accounts?
- Which login method does the product use: email/password, third-party login, or another supported method?
- How does an admin disable or enable an account?
- What role does a new account get by default?
- Which pages and actions require login, and which stay public?

Use the platform's account capability; do not build your own login or account internals.

## Questions to confirm in plain language

- Who can use the product: anyone, invited people, or accounts created by an admin?
- Should users be able to sign up themselves?
- Which login method should users see?
- Should an admin be able to disable an account? What happens to the account's data and access?
- What profile fields does the product need (name, avatar, etc.)?
- Which pages are public and which require login?

Defaults: new accounts are normal users, not admins; open sign-up only when appropriate, otherwise invite or admin-created accounts; admin can disable an account; disabled accounts lose access immediately; profile contains only fields the product actually displays.

## What the agent should default to

- Use the platform's built-in account and login capability; do not build custom login internals.
- Require login only for the pages and actions that need it; keep public pages public.
- Give every new account the normal user role by default; admin rights are granted explicitly.
- Enforce login and account-status checks on protected pages and backend actions, not only in the UI.
- Disabled accounts cannot sign in or use the product.
- Keep account management (list, disable, role changes) behind admin permission.
- Never put credentials or secrets in URLs or logs.

## Common traps

- Building custom login internals instead of using the platform account service.
- Checking login only in the frontend router while backend actions stay open.
- New accounts getting admin rights automatically.
- Disabling a user but leaving their access usable.
- No way to disable an account or recover an admin account.
- Collecting profile fields the product never uses.
- Exposing the user list or account actions to normal users.

## Minimum conceptual model

- **Account**: identity, status (active / disabled), profile fields.
- **Login method**: configured in the platform account service.
- **Role**: normal user by default; admin granted explicitly.
- **Protected vs public surface**: which pages/actions require login.
- **Account management**: admin can list/disable accounts and manage roles.

## Done when

- Sign-up, login, logout, and password recovery work through the platform account flow.
- Protected pages and backend actions reject users who are not logged in.
- New accounts get the normal user role by default.
- Admin can disable an account, and the disabled account loses access immediately.
- Public pages remain accessible without login.
- Admin account actions require admin permission.
- The product does not implement custom account internals.
