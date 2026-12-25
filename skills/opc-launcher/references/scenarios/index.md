# Scenarios index

Read only the scenario that matches the product requirement, before locking scope and tech selection.

| Scenario | Typical user request | Engineering problem |
|---|---|---|
| [permissions.md](permissions.md) | "Some pages only admins see"; "users only see their own data"; "who can create/edit/delete" | Page permissions + data CRUD permissions + roles/ownership |
| [public-app-with-admin.md](public-app-with-admin.md) | "Build a product for users"; "I'll manage content myself" | Public app + admin console, user management, admin grants, content states |
| [accounts-and-login.md](accounts-and-login.md) | "Add a login"; "users must sign up" | Account policy and lifecycle; use the platform account service |
| [file-upload.md](file-upload.md) | "Let users upload images/PDFs" | File type, size, upload frequency, storage limit, cleanup |
| [payments-and-orders.md](payments-and-orders.md) | "打赏作者", "请我喝咖啡", "add a tip button", "sell a product/subscription" | VibePay product setup, voluntary support vs paid access, orders and refunds |
| [deletion-and-retention.md](deletion-and-retention.md) | "Let users delete items"; "delete the account" | Recoverable vs permanent deletion, dependencies, cleanup |
| [async-notifications-and-jobs.md](async-notifications-and-jobs.md) | "Send email when..."; "notify on order" | Background delivery, retries, duplicates, failure visibility |
| [search-filter-pagination.md](search-filter-pagination.md) | "Add search"; "show all items in a table" | Permission-filtered search, filters, sorting, pagination |
| [quotas-and-cost-control.md](quotas-and-cost-control.md) | "Limit usage"; "prevent abuse"; "AI costs money" | Per-user quotas, frequency limits, overall budget cap |
| [metrics-and-reporting.md](metrics-and-reporting.md) | "Show me a dashboard/report" | Metric definitions, time range, freshness, report access |
| [bulk-import-export.md](bulk-import-export.md) | "Upload a CSV/Excel"; "add export" | Validation, duplicates, partial failure, export scope |
