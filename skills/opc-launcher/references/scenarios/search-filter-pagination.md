# Scenario: Search, filtering, and pagination

## What the user says

- "Add a search box."
- "Show all my items in a table."
- "Let users filter by status and date."

With a few rows everything works. The engineering problems appear when data grows or another user's data is involved.

## What this really is

A list page is three combined problems:

1. **Access scope**: search only data the current user may see.
2. **Search rules**: what fields are searchable, how filters combine, how sorting works, and how empty results are handled.
3. **Scale**: never load all rows; paginate consistently and avoid expensive queries on every keystroke.

## Questions to confirm in plain language

- What does the user expect to type into search: name, content, email, ID?
- Which filters are required: status, date range, owner, category?
- How should results be sorted by default, and can the user change it?
- Does the list need totals, counts, or export?
- Roughly how many records are expected per user and overall?

Defaults: search only the fields the user expects; filters combine with AND; newest first unless the domain says otherwise; page size bounded; deleted or hidden records excluded unless an admin explicitly views them.

## What the agent should default to

- Always apply the user's permission/scope filter before searching or counting.
- Paginate every list; never return unbounded results.
- Bound page size and reject invalid page values.
- Use stable ordering (for example time + id) so pages do not duplicate or skip rows.
- Do not search on every keystroke when data is large.
- Support an explicit empty state and distinguish "no data" from "no match".
- Treat search input as text; special characters must not break the search or change its meaning.
- Keep filter and search state when the page is refreshed or revisited.

## Common traps

- Returning all records and filtering in the browser.
- Searching across all users' data before checking permission.
- Page 2 repeats or skips rows because the sort order is not stable.
- Special characters break the search or return wrong results.
- Counting all rows on every page load when the count is expensive.
- Search returns results the user cannot open (permission leak).
- Filters reset or disappear on refresh/back navigation.
- Admin list cannot search or paginate once records grow.

## Minimum conceptual model

- **Scope**: permission filter applied first (own / assigned / all).
- **Search conditions**: search fields + filters + sort + page number and size.
- **Response**: items for this page + total (or next cursor) + current page state.

## Done when

- A user never sees records outside their permission scope in results or totals.
- Lists are paginated with a bounded page size.
- Changing pages does not duplicate or skip records under a stable sort.
- Search input with special characters is handled safely.
- Empty state clearly says whether there is no data or no match.
- Filter/search state survives refresh and back navigation where applicable.
- Large data sets do not load all rows into the browser.
