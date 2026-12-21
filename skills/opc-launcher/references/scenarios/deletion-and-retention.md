# Scenario: Deletion and data retention

## What the user says

- "Let users delete their items."
- "Add a delete button."
- "When the account is deleted, remove everything."

"Delete" is not one action. The product needs to decide what disappears, what stays recoverable, and what happens to related data.

## What this really is

Deletion has three separate questions:

1. **Visibility**: should the record disappear immediately, or be hidden until permanently removed?
2. **Recoverability**: can the user or admin restore it? For how long?
3. **Dependencies**: what happens to files, child records, references, reports, and history?

Deletion is also a permission action: only the owner or an authorized admin should be able to delete.

## Questions to confirm in plain language

- Who can delete: only the owner, an admin, or both?
- Should deletion be immediate or recoverable for a period (for example 7 or 30 days)?
- If an item is deleted, what should happen to related items (comments, files, orders, history)?
- Should the user be able to export their data before deletion?
- Does deleting an account remove the data, or just disable access?
- Are there records that must be kept for accounting or dispute reasons?

Defaults: owner can delete their own items; important records use recoverable deletion with a retention window; simple items may delete after confirmation; related private files are removed or inaccessible; permanent deletion is explicit; records that must be kept are retained.

## What the agent should default to

- Check delete permission on the backend, not only hide the delete button.
- For important records, prefer a recoverable deleted state with a restore path; simple records may delete after confirmation.
- Repeated delete requests must not break the system.
- Decide dependency behavior explicitly: cascade remove, detach, or block deletion while references exist.
- Make deleted records disappear from normal lists, search, and public pages immediately.
- Revoke access to associated private files and links on deletion.
- Keep a record of who deleted what and when.
- Provide a scheduled or explicit permanent cleanup step; do not rely on manual database edits.

## Common traps

- Hard delete with no recovery after a misclick.
- Deleting the parent record but leaving private files or child data accessible.
- Deleted records still appearing in search, reports, or public lists.
- A user deletes another user's record by changing an ID.
- Account deletion disables login but leaves personal data available forever.
- No distinction between "user deleted" and "admin removed" or "permanent cleanup".
- Accounting or order records disappear and cannot be reconciled.

## Minimum conceptual model

- **Record state**: active → deleted (recoverable) → purged; or archived when the record is kept but hidden.
- **Delete permission**: owner / admin / explicit grant.
- **Dependency rule**: cascade, detach, or block; documented per relation.
- **Retention**: recover window and cleanup after it expires.
- **Delete record**: who deleted what, when, and why.

## Done when

- Unauthorized users cannot delete another user's record through the backend.
- Deleted records disappear from lists, search, public pages, and default queries immediately.
- Soft-deleted records can be restored within the configured window.
- Private files and links tied to a deleted record stop working.
- Permanent cleanup is explicit and recorded.
- Records that must be retained for orders or accounting are not removed with ordinary deletes.
- A user's account disable/delete behavior matches what the user confirmed.
