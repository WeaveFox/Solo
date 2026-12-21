# Scenario: Quotas and cost control

## What the user says

- "Users can call AI / upload files / send messages."
- "Make it free for now."
- "Limit each user so they do not abuse it."

AI and third-party services cost real money per call. Without limits, one user or a bug can exhaust the budget.

## What this really is

Cost control has three layers:

1. **Per-user quota**: how much each user can consume in a period (calls, tokens, storage, messages).
2. **Rate limit**: how fast one user or one key can call, to prevent bursts and abuse.
3. **Overall budget**: what happens when total spend or usage reaches a hard limit.

Quota must be checked before doing expensive work and charged after success, with clear behavior when the quota runs out.

## Questions to confirm in plain language

- What is metered: number of calls, tokens, file storage, messages, or something else?
- How much does each user get per day or month? Is it free, paid, or both?
- What should happen when the limit is reached: block with a message, degrade to a cheaper option, or ask to upgrade?
- Should failed or rejected calls count against the quota?
- Who can increase a user's quota, and should changes take effect immediately?
- What is the overall budget ceiling for the product?

Defaults: count only successful billable work; check quota before calling the provider; reject with a clear message when exhausted; rate-limit requests; make admin quota changes effective immediately; alert/stop when overall spend hits a hard ceiling.

## What the agent should default to

- Count on the backend, tied to the real billable action.
- Check quota before expensive work and charge only after success; refund or do not charge on failure.
- Distinguish rate limit (too fast) from quota exhaustion (used up) in errors.
- Track usage per user and per feature so operators can see who consumes the most.
- Make quota changes and resets predictable; show the user their current usage and reset time.
- Keep an operator override for increasing quota and an overall budget cap for safety.
- Never trust client-reported usage counts.

## Common traps

- Calling the external service first and checking quota afterward.
- Charging failed or rejected calls.
- Only checking quota in the frontend.
- No rate limit: a loop or script burns the monthly budget in minutes.
- Quota resets at an unclear time or differs by timezone.
- Operator increases a user's quota but the user still sees old limits.
- No visibility into which user or feature is consuming the most.
- One bug or abusive user exhausts the whole product budget.

## Minimum conceptual model

- **Counted unit**: what is counted and when it is charged.
- **Usage record**: per user / feature / period, with reset window.
- **Quota**: allowed amount per period; zero or unlimited meaning must be explicit.
- **Rate limit**: requests per second/minute.
- **Error semantics**: rate limited vs quota exhausted vs service unavailable.
- **Operator controls**: view usage, adjust quota, overall budget cap.

## Done when

- Expensive work is not executed after quota is exhausted.
- Failed calls do not consume quota.
- Rate limiting and quota exhaustion return distinct, actionable errors.
- Client-side tampering cannot bypass quota.
- Usage is visible per user and per service, with a clear reset time.
- Admin quota changes take effect immediately.
- An overall budget cap prevents runaway spend.
