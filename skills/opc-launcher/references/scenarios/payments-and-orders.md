# Scenario: Payments and orders

The default payment setup on WeaveFox is the **Vibe Pay** cloud service (Alipay product payments): products, purchase orders, order confirmation, and quota consumption are all provided by the platform. Products and tiers are discovered once at build time through the console product list (management key) and recorded in `launch.config.json`; the running app only uses the service key for transactions. Read [references/vibe-pay.md](../vibe-pay.md) first and use its SDK and payment rules; the principles below still apply to any payment flow and to the parts Vibe Pay does not cover (order history, delivery records, manual corrections).

## Voluntary support

When users request 打赏、赞赏、支持作者、请我喝咖啡 or tips, default to **VibePay** on WeaveFox unless they chose a different provider or have an existing integration to keep. Describe the actual payment flow briefly. The provider creates an Alipay link and dynamic QR code for the order. No personal collection image is needed.

1. Keep reading, progress, exercises and completion independent of payment. A dismissible support entry after completion is enough. Do not turn support into a mandatory unlock or add accounts solely for tips.
2. Before requesting anything, check the binding and follow [product discovery](../vibe-pay.md#support-product-discovery). If setup is missing, **tell the owner** how to configure the product early and continue the free portion. Hide or disable checkout until verified. Never display simulated success or a fake payment code to visitors.
3. Match the intent to a real offering. A dedicated `ONE_TIME` product can model one-time support when appropriate. If consultation returns `ALLOW`, thank the existing supporter. Preserve the buyer identity. For arbitrary amounts or repeated tips, explain the current product limits before committing to a design. Do not generate new buyer identities to bypass an entitlement or repurpose a quota pack.
4. Render the actual tier price and billing terms. One tier needs one unambiguous button, multiple valid tiers need a choice. Keep opening the dialog read-only. Create an order only after explicit selection. Use [payment rules](../vibe-pay.md#payment-rules) for order recovery and confirmation.
5. Test with mocks first, then verify the live product and price through the deployed guest flow without starting an order. Distinguish a verified price from a verified transaction. Never initiate a live order or payment merely to smoke-test a site.

## What the user says

- "Let users pay for this."
- "Create an order and mark it paid after payment."
- "I want to sell a subscription / one-time product."

Payment is the highest-risk flow in a small product. A single missed notification or duplicate notification can cause wrong access or lost money.

## What this really is

Payments are a state machine, not a button:

- An order is created with a price snapshot and unique order number.
- The user is sent to the payment provider; the payment result arrives later.
- The same notification may arrive multiple times, out of order, or late.
- Access is granted only after the payment is confirmed and recorded once.
- Refunds, cancellations, and disputes change the order state and the granted access.

The product must never trust the browser saying "payment succeeded".

## Questions to confirm in plain language

- What is being sold: one-time purchase, subscription, credits, or a paid service?
- What does the buyer receive after payment, and for how long?
- What happens if payment fails, is cancelled, is duplicated, or is refunded?
- Can an order be retried? Should the user be able to see order history?
- Who handles refunds or manual corrections?

Defaults: create the order before payment; confirm the payment result with the payment provider, never from the browser alone; grant access once; keep an order history; make refund/cancel an explicit state change.

## What the agent should default to

- Create the order with the price recorded on the backend; never trust the amount from the browser.
- Use a unique order number so repeated clicks do not create duplicate orders.
- Confirm that the payment result really comes from the payment provider; if the result is unclear, ask the provider for the current status.
- Repeated payment notifications must not grant access twice or charge twice.
- Only mark an order paid after the payment provider confirms it; never trust the browser redirect alone.
- Grant access based on the order state, and revoke or expire access on refund/cancel when required.
- Store the payment provider reference so a paid order can be traced.
- Record order status changes (created, paid, failed, cancelled, refunded) with time and reason.

## Common traps

- Trusting the browser's "payment success" page.
- Amount or product price accepted from the client.
- Duplicate payment notifications grant access twice or create duplicate orders.
- Payment notification is missed because the request timed out, with no way to find it later.
- No way to see order history or resolve a "paid but no access" case.
- Refund changes the payment provider but not the product access.
- Marking an order paid before provider verification.

## Minimum conceptual model

- **Order**: id, user, product, amount snapshot, status, provider reference, timestamps.
- **Status flow**: pending → paid → fulfilled; pending → failed / cancelled; paid → refunded.
- **Payment result**: confirmed from the payment provider; duplicate notifications ignored.
- **Entitlement**: what the user can use after payment; derived from order status.
- **Order record**: status changes and manual corrections recorded.

## Done when

- Prices come from the backend; changing the browser amount has no effect.
- A paid order can be confirmed from the payment provider.
- Repeated payment notifications do not create duplicate payments or duplicate access.
- A "paid but not granted" case can be detected and resolved from the order record.
- Refund/cancel updates the order and the user's access consistently.
- The user can view their own orders, and cannot view another user's orders.
- Failed or cancelled payments do not grant access.
