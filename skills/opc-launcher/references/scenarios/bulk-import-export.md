# Scenario: Bulk import and export

## What the user says

- "Let me upload an Excel/CSV file of customers."
- "Add an export button."
- "Import 1000 records at once."

A bulk action looks like a loop. In practice it needs validation, partial-failure handling, duplicates, and limits.

## What this really is

Bulk import/export is a controlled pipeline:

1. **Preview and validate** before writing anything.
2. **Detect duplicates and conflicts** against existing data.
3. **Apply in batches** with clear per-row success/failure results.
4. **Allow retry** without creating duplicates.
5. **Export with the same permission scope** as the list the user can see.

## Questions to confirm in plain language

- What file formats and columns are expected? Are column names fixed or mapped by the user?
- What should happen to invalid rows: reject the whole file, or import valid rows and report errors?
- How are duplicates identified (email, phone, order number)? Update, skip, or fail?
- How large can one import be? Is background processing acceptable?
- What data can be exported, and who is allowed to export it?

Defaults: validate before writing; reject the whole file if headers are wrong; allow row-level failures with a downloadable error report; deduplicate by a confirmed key; bound file size and row count; export only data the user can see.

## What the agent should default to

- Validate the file on the backend; never trust browser validation.
- Check import/export permission before reading or writing any rows.
- Show a preview or summary before committing large imports.
- Process in chunks; do not load an entire large file into one request.
- Return a per-row result: imported / skipped / failed with reason.
- Re-importing the same file must not create duplicates; identify records by a unique field or provide a clear "skip existing" option.
- Export the user's permission scope only; exclude sensitive fields by default.
- Handle commas, quotes, line breaks, and empty values correctly.

## Common traps

- One bad row aborts the whole import with no clue which row failed.
- Importing twice creates duplicate records.
- Import accepts columns the system does not expect or silently drops data.
- Export returns every user's data regardless of permission.
- Large file causes timeout or memory exhaustion.
- CSV injection: exported cells starting with `=`, `+`, `-`, `@` execute in spreadsheets.
- No row-count or file-size limit; abuse by huge uploads.

## Minimum conceptual model

- **Import result**: total rows, success/failed counts.
- **Row result**: row number, key, status, error message.
- **Deduplication key**: field(s) that define an existing record.
- **Export scope**: same permission filter as the visible list; field allowlist.

## Done when

- Invalid files are rejected before writing any data.
- Permission is checked for every imported/exported row scope.
- Re-importing the same file does not create duplicates.
- Failed rows are reported with row number and reason, and valid rows follow the agreed policy.
- Import size and row count are bounded; large imports do not time out the request.
- Export contains only records the user may see and excludes restricted fields.
- Exported spreadsheet cells cannot execute formulas.
