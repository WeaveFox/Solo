# Scenario: Metrics and reporting

## What the user says

- "Show me a dashboard of users and orders."
- "How many people used it today?"
- "I want a monthly report."

The request sounds visual. The hard part is agreeing what each number means and keeping reporting from slowing down or breaking the product.

## What this really is

A report is a definition problem before it is a chart problem:

- What exactly is counted? (sign-ups, active users, paid orders, completed tasks)
- Over what time range and timezone?
- Is it a total, unique count, average, or conversion rate?
- Does a cancelled/refunded/deleted record count?
- How fresh does the number need to be: real-time or daily summary?

Wrong definitions create arguments later; expensive live queries create outages.

## Questions to confirm in plain language

- Which decisions will these numbers support?
- What counts as an "active user", "order", "success", or "conversion"?
- Which time range matters: today, last 7 days, this month, custom?
- Should deleted, cancelled, or test records be excluded?
- Does the operator need a live number or a daily summary?
- Who is allowed to see which reports?

Defaults: define each metric in one sentence; use a fixed timezone; exclude deleted/test records; use simple counts for small data and periodic summaries when data grows; show "as of" time.

## What the agent should default to

- Write down the metric definition and edge cases before building the chart.
- Use one timezone consistently and show the range/timezone in the UI.
- Exclude deleted, cancelled, and test data according to the confirmed rules.
- Do not scan all records on every dashboard load; use periodic summaries when data grows.
- Show the "as of" timestamp and whether data is live or delayed.
- Keep reporting read-only: a failed report must not break the main product.
- Restrict reports to authorized roles; reports may expose other users' data.

## Common traps

- "Active users" without defining active.
- Counting cancelled or refunded orders as revenue.
- Different pages showing different totals because definitions differ.
- Timezone mismatch: "today" means different days for user and operator.
- Loading all raw rows into the browser to compute totals.
- Dashboard queries slow down the main app.
- Reports visible to normal users exposing private data.

## Minimum conceptual model

- **Metric**: name + one-sentence definition + inclusion/exclusion rules.
- **Breakdown**: time, user, product, status, source.
- **Freshness**: live or daily.
- **Data source**: records or daily summaries.
- **Access**: which roles can view which reports.

## Done when

- Every metric has an explicit definition and timezone.
- Numbers match between related pages and can be explained.
- Cancelled/refunded/deleted/test records follow the agreed rules.
- The report shows its time range and "as of" time.
- Dashboard load does not scan all raw data when data grows.
- Report failures do not affect core product actions.
- Unauthorized users cannot access reports or other users' data.
