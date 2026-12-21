# Scenario: Permissions (pages and data CRUD)

## What the user says

- "Some pages should only be visible to admins."
- "Users should only see their own data."
- "Who can create, edit, or delete this?"
- "Different people have different permissions."
- "I want to give someone access to one part of the system."

Non-technical founders often describe this as "hide this page" or "show this only to me". The real requirement is permission control over both **pages** and **data**.

## What this really is

Every request has two permission questions:

1. **Page / feature access**: can this user open this page and use this action?
2. **Data access**: for this specific record, can this user create, read, update, or delete it?

Permission control needs to answer:

- Who is the user? (anonymous visitor, signed-in user, owner, admin, specific role)
- Which page or action are they using?
- Which data record are they touching?
- Which rule allows it? (role permission, ownership, explicit grant, public visibility)
- Default answer is always deny.

"Can see the page" is not the same as "can read all data on the page", and "can read" is not the same as "can update or delete".

## Questions to confirm in plain language

Ask only business questions the user can answer:

- Who uses the system: visitors, signed-in users, admins, or different roles (for example sales / support / editor)?
- Which pages or menus should each kind of user see and be able to open?
- For each kind of data, who can create it? Who can see it: only their own, assigned records, or everyone's? Who can edit it? Who can delete it?
- Does someone need admin rights, or different roles for different jobs?
- What should happen when a user's role changes or an account is disabled?
- When access is denied, should the user see "not found" or "no permission"?

If the user cannot answer, choose the safe default: private by default, deny by default, users can only manage their own data, only explicit admins can see everything, and explain the effect.

## What the agent should default to

- Deny by default; grant only the permissions explicitly configured.
- Check permissions on the backend for every page request, every action, and every data request — hiding buttons or menus is not security.
- Check all four data actions separately: create, read, update, delete. Do not treat "can view" as "can edit".
- Filter lists and search results by data scope before returning them; never return all records and filter in the browser.
- Verify ownership or assigned scope on single-record read, update, and delete.
- Support roles (for example user, editor, admin) with explicit admin grant and revoke.
- Apply permission changes immediately; a disabled user or revoked role loses access on the next request.
- Disable accounts instead of deleting them; keep a record of role and permission changes.
- Do not reveal whether a private record exists through error messages or predictable IDs.
- Keep admin pages and admin actions behind a separate backend permission check.

## Common traps

- Hiding a page or button and assuming the backend is protected.
- Protecting only pages but leaving backend data actions open.
- Returning the full list and hiding rows in the UI.
- Letting a user change an ID in a request and read or edit someone else's record.
- Checking "can view" but forgetting "can update / delete".
- Hardcoding one admin account or one role name with no way to grant or revoke permissions.
- Permission changes not taking effect until the user logs out and back in.
- Giving an admin or role more access than they need.

## Minimum conceptual model

- **Users**: anonymous visitor, signed-in user, disabled account.
- **Roles**: groups of page/action permissions (for example user, editor, admin).
- **Page permissions**: which pages/actions a role can access.
- **Data permissions**: per data type, which actions (create / read / update / delete) are allowed, and on which scope (own / assigned / all).
- **Ownership**: every record has an owner; owners get the configured owner permissions.
- **Rule**: ownership gives owner permissions; roles grant page/data permissions; otherwise deny.
- **Change record**: record role changes and sensitive actions.

## Done when

- A user without page permission cannot open the page or call its backend actions directly.
- For every data type, create / read / update / delete are checked separately on the backend.
- Lists and search results only include records the user is allowed to see.
- A user cannot read, update, or delete another user's record by changing an ID.
- Granting or revoking a role takes effect immediately.
- Disabled users lose access immediately.
- Admin pages and admin actions reject non-admin users on the backend.
- Unauthorized requests do not reveal whether a record exists.
- Role changes and sensitive actions are recorded.
