# vibe-pay — Alipay product payments (Vibe Pay)

Sell products through Alipay: create purchase orders, confirm payment, and consume quota packs. Data-plane calls (`/api/v1/cloud/vibe-pay/*`) use `Authorization: Bearer <service key>`; a successful call returns the resource **bare** (2xx). Error shape: [index.md](index.md).

Two keys, split by intent — same pattern as [oss.md](oss.md):

- **Service key** (`WEAVEFOX_API_KEY`, injected into Agentbase cloud functions): the **data plane** — consult, purchase, order query, quota query/verify/refresh. It can only act on products the app already knows and **cannot list products**.
- **Management key** (`WEAVEFOX_MANAGEMENT_KEY`, development time only): the **console product list** `GET /api/open/v1/cloud/vibe-pay/products` (`mcp:apps:read`). It discovers products and tiers; it cannot purchase or consume. How the management key is obtained and used is defined once in [index.md](index.md#prerequisites).

Product discovery happens **once while building the app**: call the console list with the management key, record what the app sells in `launch.config.json`, and never call it from the running app. Re-run discovery and rebuild when tiers or prices change. If `WEAVEFOX_MANAGEMENT_KEY` is not set in your environment, request it from the user as described in [index.md](index.md#prerequisites) and wait; never ask the owner to look up `outProductId` or `skuId` by hand or to run the list call for you — discovery is the agent's job once the key is provided.

## Overview

### Endpoints

| Method | Path | Key | Scope | Purpose |
|---|---|---|---|---|
| `GET` | `/api/open/v1/cloud/vibe-pay/products` | Management key | `mcp:apps:read` | [Console: list products](#console-list-products) — build-time discovery |
| `POST` | `/api/v1/cloud/vibe-pay/purchase/consult` | Service key | `cloud:vibe-pay:purchase-consult` | [Consult a purchase](#consult-a-purchase) |
| `POST` | `/api/v1/cloud/vibe-pay/purchase/create` | Service key | `cloud:vibe-pay:purchase-create` | [Create a purchase](#create-a-purchase) |
| `GET` | `/api/v1/cloud/vibe-pay/purchase/query` | Service key | `cloud:vibe-pay:purchase-query` | [Query a purchase](#query-a-purchase) |
| `POST` | `/api/v1/cloud/vibe-pay/quota/query` | Service key | `cloud:vibe-pay:quota-query` | [Query quota balance](#query-quota-balance) |
| `POST` | `/api/v1/cloud/vibe-pay/quota/verify` | Service key | `cloud:vibe-pay:quota-verify` | [Verify quota (deduct)](#verify-quota-deduct) |
| `POST` | `/api/v1/cloud/vibe-pay/quota/refresh` | Service key | `cloud:vibe-pay:quota-refresh` | [Refresh quota verification](#refresh-quota-verification) |
| `GET` | `/api/v1/cloud/vibe-pay/capabilities` | Service key | `cloud:vibe-pay:capabilities-query` | [Capabilities](#capabilities) |

There is no data-plane product list: the service key never lists products, so the console list above is the only discovery path.

### Product types

Three product types, distinguished by `billingMode`:

| `billingMode` | Meaning | After `PAID` |
|---|---|---|
| `ONE_TIME` | Buy once, forever | `purchase/consult` returns `decision = ALLOW` |
| `ONE_TIME_DURATION` | Time-limited pack (`durationPeriod`) | `purchase/consult` returns `decision = ALLOW` within `validFrom` / `validUntil` |
| `QUANTITY` | Quota pack (`quotaAmount` of `quotaUnit`): a balance deducted per use | `quota/query` balance rises; deduct with `quota/verify` |

### Shared objects

ChargingOption — a pricing tier, returned by the console product list and by `purchase/consult`:

| Field | Type | Description |
|---|---|---|
| `skuId` | string | Tier ID; pass it as `skuId` when creating a purchase (optional for single-tier products) and record it in `launch.config.json` |
| `planId` | string | Upstream plan ID |
| `displayName` | string | Tier name |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | Same values as the product |
| `price` | string | Price in yuan, e.g. `"0.10"` |
| `currency` | string | `CNY` |
| `priceVersion` | number | Price version |
| `entitlementRule` | string | `PERPETUAL` / `QUOTA` / ... |
| `durationPeriod` | `WEEK` \| `MONTH` \| `QUARTER` \| `YEAR` | Duration packs only |
| `quotaUnit` / `quotaAmount` | `COUNT` \| `POINT` / number | Quota packs only: unit and included quantity |

## Getting started

1. Enable `vibe-pay` for the Pages app: `PATCH /api/open/v1/cloud/apps/{publicId}/services/vibe-pay` with `{ "enabled": true }` (management key — [index.md](index.md#enable--disable-a-service)).
2. Discover products with the management key: `GET /api/open/v1/cloud/vibe-pay/products?publicId={publicId}` ([Console: list products](#console-list-products)). Omit `publicId` to list every product in your workspace plus your personal products. Match the user's request to a product by `productName`; only `capabilityStatus = ENABLED` products can be sold. Products are **not** created through the API — when nothing matches, ask the owner to create it in the WeaveFox console (`/vibe-pay/mine/products`) and pick it up from the next list call; a product that is not yet `ENABLED` comes back with a `configurationUrl` for completing the Alipay setup.
3. Record the products and tiers the app sells in `launch.config.json` under the backend entry's `config.vibePay.products` — not in environment variables ([project-binding.md](core/project-binding.md)). The runtime cannot list products, so each entry carries the `outProductId`, its `billingMode`, and the tiers (`skuId` plus display name and price) the app may offer. Quota packs return 400 from `purchase/consult`, so this is the only way the app learns their tiers:

```json
{
  "provider": "weavefox-cloud",
  "capabilities": ["auth", "database", "functions", "payments"],
  "config": {
    "vibePay": {
      "products": {
        "ebook-quota": {
          "outProductId": "<outProductId>",
          "productName": "云谌的电子书",
          "billingMode": "QUANTITY",
          "options": [
            { "skuId": "<skuId>", "displayName": "体验", "price": "0.10" },
            { "skuId": "<skuId>", "displayName": "会员", "price": "0.20" }
          ]
        },
        "ebook-lifetime": {
          "outProductId": "<outProductId>",
          "productName": "云谌的电子书（永久）",
          "billingMode": "ONE_TIME",
          "options": [{ "skuId": "<skuId>", "displayName": "买断", "price": "9.90" }]
        }
      }
    }
  }
}
```

### Where the key comes from

- **Deployed app**: after enabling the service, the platform injects the app's service key as `WEAVEFOX_API_KEY` inside Agentbase cloud functions. The SDK reads it automatically; do not add it to `envVars` or `secretVarNames`, and never call Vibe Pay from the browser — the static Pages output holds no keys.
- **Any other server**: the SDK works from any Node server that has a service key in `WEAVEFOX_API_KEY` — a project key created in the console (`/vibe-pay/mine/api-key`) or an app key. The key must be bound to an app/project (`sk-wf-app-v1-…`); a workspace key is rejected with 403. The SDK always calls `https://www.weavefox.cn/api/v1/cloud`; there is no base-URL override.

## Weaver SDK (Recommended)

Use `createVibePay()` from `@weavefox/weaver` inside the Agentbase cloud function. It is server-only.

```js
import { createVibePay, VibePayPaymentError } from '@weavefox/weaver';

const vibePay = createVibePay();
// outProductId and skuId come from launch.config.json (recorded at build time); the runtime never lists products
const order = await vibePay.createPurchase({ outProductId, buyerId, outRequestNo, skuId });
// show order.purchaseQrCode as <img src> and order.purchaseUrl as the payment link

// Long-lived servers only; inside a cloud function the client polls queryPurchase instead (see Payment rules)
const paid = await vibePay.waitForPayment(order.outRequestNo); // polls queryPurchase every 15 s, up to 10 min
const quota = await vibePay.queryQuota({ outProductId, buyerId });
const consumption = await vibePay.verifyQuota({ outProductId, buyerId, outRequestNo, amount, consumeReason });
```

| Method | Endpoint |
|---|---|
| `consultPurchase({ outProductId, buyerId })` | `POST /purchase/consult` |
| `createPurchase({ outProductId, buyerId, outRequestNo, skuId? })` | `POST /purchase/create` |
| `queryPurchase(outRequestNo)` | `GET /purchase/query` |
| `queryQuota({ outProductId, buyerId })` | `POST /quota/query` |
| `verifyQuota({ outProductId, buyerId, outRequestNo, amount, consumeReason })` | `POST /quota/verify` |
| `refreshQuota({ outProductId, buyerId, outRequestNo })` | `POST /quota/refresh` |
| `getCapabilities()` | `GET /capabilities` |
| `waitForPayment(outRequestNo, { intervalMs = 15000, timeoutMs = 600000, signal? })` | polls `queryPurchase` |

Failed HTTP requests throw `CloudError` with `status` and the platform `code` (the error `type` when no `code` is present). `waitForPayment` resolves with the order once `paymentStatus = PAID`; otherwise it throws `VibePayPaymentError` with `reason` `EXPIRED`, `FAILED` (the order's `entryStatus`), `REFUNDED` (the order's `paymentStatus`), or `TIMEOUT`, and the last order seen in `order`. Transient failures while polling (429 `rate_limit_error`, 502/503/504, network errors) are retried until the timeout; any other error is thrown immediately. Branch on `status` / `code` / `reason`, never on message text. Inputs are checked against the platform limits (lengths of `buyerId`, `outRequestNo`, `skuId`, `consumeReason`; integer `amount` in 1–99999999) before any request is sent; invalid input throws `TypeError`.

## Payment rules

- **`buyerId`** is the app's own stable user ID (1–256 chars): the logged-in user's ID, never an email that can change or a value chosen by the browser. Quota and orders belong to the buyer, so the same user must always use the same value.
- **`outRequestNo`** is the idempotency key (1–128 chars). Generate it once per new purchase and persist it (orders table or the client's pending-order state); every retry of the same purchase reuses it. Reusing it with different parameters returns 409.
- **Payment status comes from `purchase/query` only.** `paymentStatus = PAID` is written after the platform confirms with Alipay — there is no callback to receive. `UNKNOWN` means *not confirmed yet*, not unpaid: never tell the user to pay again. When `entryStatus = EXPIRED` the payment link is dead — stop polling and create a new order with a new `outRequestNo`.
- **Polling**: query every 15 s or more, for at most 10 minutes (the payment link is valid for about 30 minutes). If the order is still `UNKNOWN` after 10 minutes, tell the user the result is still processing and let them check later; do not report a failure. In a cloud function the client drives this loop with `queryPurchase` (functions time out long before 10 minutes); the SDK's `waitForPayment` is for long-lived servers only.
- **Rate limits and metering**: every data-plane call is metered and rate limited per key; a burst of parallel calls (for example one `quota/refresh` per chapter at once) returns 429 `rate_limit_error`. Issue platform calls one at a time, cache answers that cannot change (an entitlement or a successful deduction), and never fan out per-item checks on page load.
- **Quota packs**: do not call `purchase/consult` (it returns 400). Before creating the order, record `queryQuota().remaining` as the baseline; after `PAID`, poll `queryQuota` until `remaining` is above the baseline — that confirms the quota arrived.
- **One-time / duration packs**: after `PAID`, call `purchase/consult`; `decision = ALLOW` means the entitlement is active and the product may be delivered.
- **Quota delivery**: deduct at delivery time with `quota/verify`. Deliver only when `consumeStatus = SUCCEEDED`; when it is `PROCESSING`, call `quota/refresh` with the same `outRequestNo` until it settles. Insufficient balance is HTTP 429 `insufficient_quota`.
- Products, tiers and prices come from the console product list captured in `launch.config.json` at build time; the service key cannot fetch them. Validate the browser-sent `outProductId` / `skuId` against that whitelist and never accept an amount or product from the browser.

## API reference

### Console: list products

`GET /api/open/v1/cloud/vibe-pay/products` (scope `mcp:apps:read`, management key)

One endpoint, two depths — same convention as [quotas](index.md#query-quotas):

- **no `publicId`** → the caller's workspace products plus personal products, across apps
- **`?publicId={publicId}`** → the products that app can sell (its workspace products plus the app owner's personal products). Only the app owner may read them: a read-only collaborator gets 403; an unknown or inaccessible app → 404

This is the **only** product-list endpoint. It is read-only, is not metered against the service quota, and works whether or not the service is enabled for the app. It is a development-time call: never ship the management key in frontend code.

Response `{ products: Product[] }`:

| Field | Type | Description |
|---|---|---|
| `outProductId` | string | Product ID; used in every data-plane call and recorded in `launch.config.json` |
| `productName` / `productIconUrl` | string | Display name and icon |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| `NOT_CONFIGURED` \| `CONFIGURING` \| `PENDING` \| `ACTION_REQUIRED` \| `TERMINATED` | Whether the product can be sold; only `ENABLED` products may be offered |
| `statusVersion` | number | Increments when the product state changes |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | Buy-once / time pack / quota pack |
| `quotaUnit` | `COUNT` \| `POINT` | Quota packs only |
| `reasonMessage` | string \| null | Why the product is not sellable |
| `chargingOptions[]` | ChargingOption[] | Pricing tiers — see [Shared objects](#shared-objects) |
| `configurationUrl` | string | Only on products whose `capabilityStatus` is not `ENABLED`: the Alipay setup page the owner must complete before the product can be sold |

### Consult a purchase

`POST /api/v1/cloud/vibe-pay/purchase/consult` (scope `cloud:vibe-pay:purchase-consult`)

Access decision for one-time and duration products. Quota packs return 400 `invalid_request_error` — use the quota balance instead.

Parameters (body; unknown fields are rejected with 400):

| Parameter | Type | Required | Description |
|---|---|---|---|
| `outProductId` | string (1-128) | Yes | Product ID |
| `buyerId` | string (1-256) | Yes | Buyer ID |

Response (everything except `decision`, `capabilityStatus` and `chargingOptions` may be absent):

| Field | Type | Description |
|---|---|---|
| `decision` | `ALLOW` \| `PURCHASE_REQUIRED` \| `DENY` | `ALLOW`: entitlement active; `PURCHASE_REQUIRED`: show the purchase entry; `DENY`: refuse |
| `reasonCode` | string | Decision reason, e.g. `NO_ENTITLEMENT` |
| `validFrom` / `validUntil` | string \| null | Entitlement window |
| `productName` / `productIconUrl` | string | Product display |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| … | Product state |
| `chargingOptions[]` | ChargingOption[] | Pricing tiers — see [Shared objects](#shared-objects) |
| `purchaseUrl` / `purchaseQrCode` | string | Payment link and QR image, usable as-is |

### Create a purchase

`POST /api/v1/cloud/vibe-pay/purchase/create` (scope `cloud:vibe-pay:purchase-create`)

Creates the Alipay order for one tier. The same `outRequestNo` returns the original order; the same `outRequestNo` with different parameters returns 409.

Parameters (body):

| Parameter | Type | Required | Description |
|---|---|---|---|
| `outProductId` | string (1-128) | Yes | Product ID |
| `buyerId` | string (1-256) | Yes | Buyer ID |
| `outRequestNo` | string (1-128) | Yes | Idempotency key — generate once, persist, reuse on retries |
| `skuId` | string (1-128) | No | Tier ID; omit for single-tier products (the response then carries no `chargingOption`) |

Response:

| Field | Type | Description |
|---|---|---|
| `orderNo` | string | Platform order number (`vp_` + 32 hex chars) |
| `outRequestNo` | string | Echo of the request number |
| `purchaseUrl` | string \| null | Alipay payment link |
| `purchaseQrCode` | string \| null | QR image URL — use directly as `<img src>`, do not re-encode |
| `expireTime` | string \| null | When the payment link expires (about 30 minutes) |
| `paymentStatus` | `PAID` \| `REFUNDED` \| `UNKNOWN` | `UNKNOWN` at creation; confirm with the query endpoint |
| `chargingOption` | ChargingOption \| null | The tier purchased; `null` when the order was created without `skuId` |

### Query a purchase

`GET /api/v1/cloud/vibe-pay/purchase/query?outRequestNo=...` (scope `cloud:vibe-pay:purchase-query`)

Returns the platform's record of the order. An unconfirmed order triggers one immediate Alipay query during this call. Poll every 15 s or more.

Parameters (query):

| Parameter | Type | Required | Description |
|---|---|---|---|
| `outRequestNo` | string | Yes | The request number used to create the purchase |

Response:

| Field | Type | Description |
|---|---|---|
| `id` | string | Record ID |
| `orderNo` | string | Platform order number |
| `outRequestNo` | string | Merchant request number |
| `outProductId` | string | Product ID |
| `buyerKey` | string | Hash of `buyerId`; the raw ID is never returned |
| `skuId` / `billingMode` | string | Purchased tier and product type |
| `quotedAmount` / `paidAmount` | string \| null | Quoted / actually paid amount |
| `currency` | string | `CNY` |
| `entryStatus` | `READY` \| `EXPIRED` \| `FAILED` \| `UNKNOWN` | `EXPIRED`: the link is dead — stop polling and create a new order |
| `paymentStatus` | `PAID` \| `REFUNDED` \| `UNKNOWN` | Confirmed by Alipay; `UNKNOWN` = not confirmed yet, not unpaid. Refund status is not synced yet |
| `paymentCheckedAt` / `paymentStatusSource` | string \| null | Last Alipay check time and its source (`ALIPAY_QUERY`) |
| `tradeNo` | string \| null | Alipay trade number |
| `purchaseUrl` | string \| null | Payment link |
| `expireTime` / `paidAt` | string \| null | Expiry and payment time |
| `createdAt` / `updatedAt` | string | Record timestamps |

### Query quota balance

`POST /api/v1/cloud/vibe-pay/quota/query` (scope `cloud:vibe-pay:quota-query`)

Balance of a quota pack for one buyer. The query does not reserve quota; after payment, poll it until `remaining` exceeds the baseline recorded before the purchase.

Parameters (body): `outProductId`, `buyerId` (same as consult).

Response:

| Field | Type | Description |
|---|---|---|
| `quotaUnit` | `COUNT` \| `POINT` | Unit |
| `total` / `used` / `remaining` | number | Granted / consumed / remaining |
| `asOfTime` | string | Time of the balance |

### Verify quota (deduct)

`POST /api/v1/cloud/vibe-pay/quota/verify` (scope `cloud:vibe-pay:quota-verify`)

Atomically deducts `amount` from the buyer's balance. Insufficient balance returns 429 `insufficient_quota`.

Parameters (body):

| Parameter | Type | Required | Description |
|---|---|---|---|
| `outProductId` | string (1-128) | Yes | Product ID |
| `buyerId` | string (1-256) | Yes | Buyer ID |
| `outRequestNo` | string (1-128) | Yes | Consumption idempotency key — reuse it for every retry of the same deduction |
| `amount` | integer (1-99999999) | Yes | Amount to deduct |
| `consumeReason` | string (1-256) | Yes | Reason, e.g. `下载《书名》` |

Response:

| Field | Type | Description |
|---|---|---|
| `action` | `VERIFY` \| `REFRESH` | Operation |
| `consumeStatus` | `SUCCEEDED` \| `FAILED` \| `PROCESSING` | Deliver only on `SUCCEEDED`; call refresh on `PROCESSING` |
| `consumeOrderId` | string \| null | Upstream consumption order number |
| `consumed` | number | Amount actually deducted |
| `remaining` | number \| null | Balance after the deduction — not the live balance; query `quota/query` for that |
| `reasonCode` | string \| null | Reason when failed or processing |
| `updateTime` | string | Status time |

### Refresh quota verification

`POST /api/v1/cloud/vibe-pay/quota/refresh` (scope `cloud:vibe-pay:quota-refresh`)

Final status of a verify call, for recovery after `PROCESSING` or a timeout. Must reuse the verify call's `outRequestNo`; an unknown one returns 404.

Parameters (body): `outProductId`, `buyerId`, `outRequestNo`.

Response: same shape as verify, with `action = REFRESH` (or `VERIFY` when the original verification is still what is reported).

### Capabilities

`GET /api/v1/cloud/vibe-pay/capabilities` (scope `cloud:vibe-pay:capabilities-query`)

Capability switches and platform limitations; call it once during integration to detect what is available. The service is metered per call (`unit: calls`); read the per-key `qps` / `qpm` and monthly quota from [Query quotas](index.md#query-quotas) instead of hardcoding them.

| Field | Type | Description |
|---|---|---|
| `apiVersion` | string | API version (`1.0`) |
| `providerConfigured` | boolean | Whether Alipay is configured |
| `capabilities` | object | `purchaseConsult`, `purchase`, `purchaseRequestQuery`, `entitlementQuery`, `consumption`, `consumptionQuery` — each a boolean (there is no product-list switch: the service key never lists products) |
| `limitations` | string[] | Platform limitations in plain text |

### Errors

| HTTP | `error.type` | `error.code` | What to do |
|---|---|---|---|
| 400 | `invalid_request_error` | — | Fix the parameters; consult on a quota pack also lands here |
| 401 | `authentication_error` | — | Key missing, invalid, or reset; also when a management key is used on a data-plane call (management keys only call the console endpoints) |
| 403 | `permission_error` / `service_disabled` | — | Service not enabled for the app (scope missing), app dormant, temporarily disabled by the platform, or a workspace key used instead of an app/project-bound key |
| 404 | `not_found_error` | — | Order or consumption record does not exist; a product missing from the owner's inventory comes back as `cloud_service_error` with the message 未找到该商品的初始化记录 |
| 409 | `invalid_request_error` | — | `outRequestNo` reused with different parameters — use the original parameters or a new number |
| 429 | `rate_limit_error` | — | Per-key rate limit (`qps` or `qpm`) reached — back off and retry |
| 429 | `insufficient_quota` | — | Balance insufficient, or the monthly call quota is exhausted |
| 502 | `cloud_service_error` | `upstream_error` | Alipay upstream failure — retry with the same `outRequestNo` |
| 504 | `cloud_service_error` | `upstream_timeout` | Alipay timeout — retry with the same `outRequestNo` |

Time fields are ISO 8601 strings or `yyyy-MM-dd HH:mm:ss`; use the returned value as-is.

### Scenarios

- Paid digital content, memberships, usage packs, and point packs
- Purchase flow: console product list → `purchase/consult` → `purchase/create` → `purchase/query` polling
- Quota flow: `quota/query` → server-side `quota/verify` → `quota/refresh` when the result is `PROCESSING`

## Minimal example: function creates the order, frontend polls

One Hono multi-route function (see the adapter shim in [agentbase/functions.md](agentbase/functions.md#multi-endpoint-functions-hono)) wraps the SDK. The buyer ID is the platform-injected user ID, never a body field.

```js
import { Hono } from 'hono';
import { createVibePay } from '@weavefox/weaver';

const app = new Hono();
const vibePay = createVibePay();
// Product IDs from launch.config.json, baked in at build time — never taken from the browser
const products = { 'ebook-quota': '<outProductId>' };

app.post('/orders', async (c) => {
  const { outRequestNo, skuId } = await c.req.json();
  const order = await vibePay.createPurchase({
    outProductId: products['ebook-quota'],
    buyerId: c.req.header('x-appwrite-user-id'),
    outRequestNo,
    skuId,
  });
  return c.json(order); // purchaseQrCode + purchaseUrl + expireTime for the payment page
});

app.get('/orders/:outRequestNo', async (c) => {
  const order = await vibePay.queryPurchase(c.req.param('outRequestNo'));
  return c.json(order);
});

app.post('/orders/:outRequestNo/consume', async (c) => {
  const { outRequestNo } = c.req.param();
  const consumption = await vibePay.verifyQuota({
    outProductId: products['ebook-quota'],
    buyerId: c.req.header('x-appwrite-user-id'),
    outRequestNo: `${outRequestNo}-consume`, // stable per delivery, so retries do not deduct twice
    amount: 1,
    consumeReason: '下载电子书',
  });
  return c.json(consumption); // deliver only when consumeStatus === 'SUCCEEDED'
});

// ...onError + adapter shim as in agentbase/functions.md
```

Frontend (static, no keys): generate `outRequestNo` once per purchase and keep it until the order settles, then poll every 15 s.

```ts
const outRequestNo = localStorage.getItem('pendingOrder') ?? crypto.randomUUID();
localStorage.setItem('pendingOrder', outRequestNo);

const execution = await functions.createExecution({
  functionId, xpath: '/orders', method: 'POST',
  body: { outRequestNo, skuId }, // XPath param is xpath, not path
});
const order = JSON.parse(execution.responseBody);
// render <img src={order.purchaseQrCode}> and <a href={order.purchaseUrl}>

const timer = setInterval(async () => {
  const result = await functions.createExecution({ functionId, xpath: `/orders/${outRequestNo}`, method: 'GET' });
  const { paymentStatus, entryStatus } = JSON.parse(result.responseBody);
  if (paymentStatus === 'PAID') {
    clearInterval(timer);
    localStorage.removeItem('pendingOrder');
    // call /orders/:outRequestNo/consume, then deliver on consumeStatus === 'SUCCEEDED'
  } else if (entryStatus === 'EXPIRED') {
    clearInterval(timer);
    localStorage.removeItem('pendingOrder'); // ask the user to order again — a new outRequestNo is generated next time
  }
}, 15000);
```
