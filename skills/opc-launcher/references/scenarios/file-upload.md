# Scenario: File upload

## What the user says

- "Let users upload an avatar / image / PDF."
- "I need a file upload button."
- "Users can attach files to their records."

Non-technical founders usually only think about the upload button. The practical engineering basics are limits: what can be uploaded, how big, how often, and what happens to the file afterwards.

## What this really is

Upload has a few simple rules that must be enforced on the backend:

- **File type**: only an explicit allowlist of types is accepted.
- **File size**: a hard maximum per file.
- **Upload frequency**: a per-user rate limit so one account cannot flood storage.
- **Storage limit**: optional total file count or total size per user.
- **Ownership and cleanup**: files belong to the user/record that uploaded them; deleting the record cleans up or detaches its files.

Upload permission (who may upload or delete) follows the permission rules for the page and data.

## Questions to confirm in plain language

- What file types do users need to upload: images, PDFs, documents, audio, video?
- What is the largest file a user may upload?
- How many files or how much total storage should each user get?
- Should files be shown publicly, or only to the owner / people with permission?
- When a record or account is deleted, should its files be deleted too?

Defaults: allow only a small allowlist of common types, cap file size, rate-limit uploads per user, use generated file names, and clean up files when the owning record is deleted.

## What the agent should default to

- Enforce allowed types, max size, and upload frequency on the backend.
- Check the real file content/type, not only the file extension.
- Generate a safe storage name; never use the uploaded filename as a path.
- Store the file record with owner, size, type, and related business record.
- Do not leave partial records or orphan files when upload fails.
- Remove or detach files when the owning record is deleted, according to the confirmed rule.
- Reject dangerous types that can execute in the app origin (for example HTML/SVG when served inline).
- Apply the same upload permission check to every upload request.

## Common traps

- Accepting any file type or unlimited size.
- Checking only the extension; renaming an executable to `.jpg` bypasses it.
- No upload rate limit, so one user fills the storage quota.
- Using the original filename as the storage path (path traversal or collisions).
- Upload succeeds but the business record is not created, leaving orphan files.
- Deleting a record leaves its files accessible or stored forever.
- Any logged-in user can delete another user's file.

## Minimum conceptual model

- **File record**: owner, storage key, name, type, size, related record.
- **Upload rules**: allowed types, max size, per-user frequency limit, optional storage cap.
- **Lifecycle**: upload → attached to record → replaced / deleted with cleanup.
- **Permission**: who may upload/delete is checked by the permission rules.

## Done when

- Unsupported file types and oversized files are rejected.
- A user cannot upload faster than the configured frequency limit.
- A user cannot exceed the configured storage limit.
- Upload failure leaves no orphan file or broken record.
- Files are stored with generated names, not raw user paths.
- Deleting a record handles its files according to the confirmed rule.
- A user cannot delete another user's file.
