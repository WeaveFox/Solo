---
name: tracking
description: 为应用提供用户行为埋点能力，采集自定义事件，并在用户访问可视化页面中呈现和分析用户行为数据，包括访问趋势、浏览器、设备、操作系统、语言、域名来源、自定义事件漏斗等。
---

# 采集自定义事件

使用 `@weavefox/weaver` SDK 的 `track` 方法采集用户行为，无需初始化，也不要直接访问 `window.WFTK`。

## 核心 API

```ts
import { track } from '@weavefox/weaver';

track('event_name', {
  key: 'value',
});
```

只需传**事件名**和**业务数据**。SDK 会自动附带时间戳、设备指纹、会话、页面 URL 等通用字段，并处理 SDK 不存在时的判空，业务代码无需额外防护。

## 案例 1：点击「注册」按钮

```ts
import { track } from '@weavefox/weaver';

document.getElementById('signup-btn')?.addEventListener('click', () => {
  track('signup_click', {
    label: 'header-signup',
    page: 'home',
  });
});
```

## 案例 2：订单提交成功或失败

接口回调、业务流转等非点击场景同样调用 `track`，在 `data` 中携带订单号、金额等业务字段。

```ts
import { track } from '@weavefox/weaver';

async function submitOrder() {
  const res = await fetch('/api/order', { method: 'POST' });
  const result = await res.json();

  if (res.ok) {
    track('order_submit_success', {
      orderId: result.orderId,
      amount: result.amount,
      currency: 'CNY',
    });
  } else {
    track('order_submit_fail', {
      reason: result.error,
    });
  }
}
```

## 注意事项

- 事件名使用语义清晰的 `snake_case`，如 `button_click`、`order_submit_success`、`form_submit_error`。
- `data` 只放**业务字段**；URL、设备、会话等通用字段由 SDK 自动采集，不要重复传。
- 统一调用从 `@weavefox/weaver` 导入的 `track`，不要直接调用 `window.WFTK.track`。
