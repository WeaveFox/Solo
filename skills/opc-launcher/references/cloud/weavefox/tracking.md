# tracking: user behavior

WeaveFox hosting injects `window.WFTK` in the browser. Calls do nothing if the tracker is absent, such as during local development.

## Weaver SDK (Recommended)

```js
import { createTracker } from '@weavefox/weaver';

const tracker = createTracker();
tracker.track('signup_click', { source: 'header' });
```

- Use `snake_case` event names. Track `signup_click` on click and `signup_success` only after signup succeeds.
- The data object is optional. Pass business fields such as `source` or `plan`, not credentials or personal data. Page, session, and device context is added automatically.
