# tracking: user behavior

WeaveFox hosting injects `window.WFTK` in the browser. Calls do nothing if the tracker is absent, such as during local development.

## Weaver SDK (Recommended)

### Button Click

```js
import { createTracker } from '@weavefox/weaver';

const tracker = createTracker();

document.getElementById('signup-btn')?.addEventListener('click', () => {
  tracker.track('signup_click', { source: 'header' });
});
```

### Order Submission

Reuse the tracker above. This example assumes the order API returns `orderId`, `amount`, and `currency` on success.

```js
async function submitOrder(order) {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });

  if (!response.ok) {
    tracker.track('order_submit_fail', { status: response.status });
    return;
  }

  const { orderId, amount, currency } = await response.json();
  tracker.track('order_submit_success', { orderId, amount, currency });
}
```

Use `snake_case` event names and pass only business fields, not credentials or personal data. Timestamp, page, session, and device context is added automatically.
