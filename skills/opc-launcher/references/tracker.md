# tracker：用户行为

## Solo SDK（推荐）

仅限浏览器，不适用于云函数。WeaveFox 注入 `window.WFTK`；缺少它时调用不会生效。

### 按钮点击

```js
import { createTracker } from '@weavefox/solo';

const tracker = createTracker();
document.getElementById('signup-btn')?.addEventListener('click', () => {
  tracker.track('signup_click', { source: 'header' });
});
```

### 订单提交

```js
const { ok, status } = await submitOrder(order); // The app's order request.
tracker.track(ok ? 'order_submit_success' : 'order_submit_fail', { status });
```

仅使用 `snake_case` 命名和业务字段。不要发送凭证或个人数据。页面和会话上下文会自动采集。
