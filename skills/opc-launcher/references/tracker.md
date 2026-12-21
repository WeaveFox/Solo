# tracker: user behavior

## Weaver SDK (Recommended)

Browser only, not cloud functions. WeaveFox injects `window.WFTK`; calls do nothing without it.

### Button Click

```js
import { createTracker } from '@weavefox/weaver';

const tracker = createTracker();
document.getElementById('signup-btn')?.addEventListener('click', () => {
  tracker.track('signup_click', { source: 'header' });
});
```

### Order Submission

```js
const { ok, status } = await submitOrder(order); // The app's order request.
tracker.track(ok ? 'order_submit_success' : 'order_submit_fail', { status });
```

Use `snake_case` names and business fields only. Don't send credentials or personal data. Page and session context is automatic.
