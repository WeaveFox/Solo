# vibe-pay — Alipay product payments (Vibe Pay)

Sell products through Alipay: create purchase orders, confirm payment, and consume quota packs. Data-plane calls (`/api/v1/cloud/vibe-pay/*`) use `Authorization: Bearer <service key>`; the console product list (`/api/open/v1/cloud/vibe-pay/products`) uses a management key with `mcp:apps:read`. Error shape: [index.md](index.md).

Start with [product discovery](#support-product-discovery). In a host-managed project, use the host's payment SDK and account tools when provided. The two keys below apply to standalone Solo integrations.

- **Service key** (`WEAVEFOX_API_KEY`, injected into Agentbase cloud functions): the **data plane** — consult, purchase, order query, quota query/verify/refresh. It can only act on products the app already knows and **cannot list products**.
- **Management key**: the **console product list** — build-time discovery of products and tiers; it cannot purchase or consume. The management key itself is covered in [index.md](index.md#prerequisites).

For standalone Solo, record verified offerings in `launch.config.json` at build time. The running app never lists management inventory. Re-run discovery and rebuild when tiers or prices change.

Three product types, distinguished by `billingMode`:

| `billingMode` | Meaning | After `PAID` |
|---|---|---|
| `ONE_TIME` | Buy once, forever | `purchase/consult` returns `decision = ALLOW` |
| `ONE_TIME_DURATION` | Time-limited pack (`durationPeriod`) | `purchase/consult` returns `decision = ALLOW` within `validFrom` / `validUntil` |
| `QUANTITY` | Quota pack (`quotaAmount` of `quotaUnit`): a balance deducted per use | `quota/query` balance rises; deduct with `quota/verify` |

## Solo SDK (Recommended)

Enable `vibe-pay` for the app ([index.md](index.md#enable--disable-a-service)), then use `createVibePay()` from `@weavefox/solo` inside an Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call Vibe Pay from the browser — the static Pages output holds no keys. The service key must be bound to an app/project (a project key from https://www.weavefox.cn/vibe-pay/mine/api-key, or an app key); a workspace key is rejected with 403.

```js
import { createVibePay } from '@weavefox/solo';

const vibePay = createVibePay();
// outProductId and skuId come from launch.config.json (recorded at build time); the runtime never lists products
const order = await vibePay.createPurchase({ outProductId, buyerId, outRequestNo, skuId });
// show order.purchaseQrCode as <img src> and order.purchaseUrl as the payment link
// payment status: the frontend polls queryPurchase through the function every 15 s (see Payment rules)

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
| `waitForPayment(outRequestNo, { intervalMs = 15000, timeoutMs = 600000, signal? })` | polls `queryPurchase` for up to 10 minutes — longer than a function's timeout, so the frontend does the polling |

Failed HTTP requests throw `CloudError` with `status` and the platform `code` (the error `type` when no `code` is present). `waitForPayment` resolves with the order once `paymentStatus = PAID`; otherwise it throws `VibePayPaymentError` with `reason` `EXPIRED`, `FAILED` (the order's `entryStatus`), `REFUNDED` (the order's `paymentStatus`), or `TIMEOUT`, and the last order seen in `order`. Transient failures while polling (429 `rate_limit_error`, 502/503/504, network errors) are retried until the timeout; any other error is thrown immediately. Branch on `status` / `code` / `reason`, never on message text. Inputs are checked against the platform limits (lengths of `buyerId`, `outRequestNo`, `skuId`, `consumeReason`; integer `amount` in 1–99999999) before any request is sent; invalid input throws `TypeError`.

The buyer ID is the logged-in user's ID whenever the app has login: with Agentbase (Appwrite) auth the platform injects it as `x-appwrite-user-id` and the function reads it from the header — never from a body field. An app without login may generate the buyer ID in the browser instead (see Payment rules); in that case the frontend sends it with every request and the function passes it through unchanged. A consumption's `outRequestNo` is fixed per delivery (for example `${orderOutRequestNo}-consume`) so retries do not deduct twice. The static frontend creates the order through the function, keeps the `outRequestNo` until the order settles, and polls every 15 s. On the first attempt it calls `purchase/create` directly — do not query first, a new order number does not exist yet and the query only produces a 404; after a reload the persisted number is passed to `purchase/create` again, which returns the existing order, or to `purchase/query`. Never generate a new number while one is still pending.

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
    // consume (quota packs) or consult (one-time packs), then deliver
  } else if (entryStatus === 'EXPIRED') {
    clearInterval(timer);
    localStorage.removeItem('pendingOrder'); // ask the user to order again — a new outRequestNo is generated next time
  }
}, 15000);
```

## Consult a purchase

`POST /api/v1/cloud/vibe-pay/purchase/consult` (scope `cloud:vibe-pay:purchase-consult`)

Access decision for one-time and duration products. Quota packs return 400 `invalid_request_error` — use the quota balance instead.

Parameters (body; unknown fields are rejected with 400):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | Product ID |
| `buyerId` | body | string (1-256) | Yes | Buyer ID |

Response (everything except `decision`, `capabilityStatus` and `chargingOptions` may be absent):

| Field | Type | Description |
|---|---|---|
| `decision` | `ALLOW` \| `PURCHASE_REQUIRED` \| `DENY` | `ALLOW`: entitlement active; `PURCHASE_REQUIRED`: show the purchase entry; `DENY`: refuse |
| `reasonCode` | string | Decision reason, e.g. `NO_ENTITLEMENT` |
| `validFrom` / `validUntil` | string \| null | Entitlement window |
| `productName` / `productIconUrl` | string | Product display |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| … | Product state |
| `chargingOptions[]` | ChargingOption[] | Pricing tiers — same shape as in [Console: list products](#console-list-products) |
| `purchaseUrl` / `purchaseQrCode` | string | Payment link and QR image, usable as-is |

## Create a purchase

`POST /api/v1/cloud/vibe-pay/purchase/create` (scope `cloud:vibe-pay:purchase-create`)

Creates the Alipay order for one tier. The same `outRequestNo` returns the original order; the same `outRequestNo` with different parameters returns 409.

Parameters (body):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | Product ID |
| `buyerId` | body | string (1-256) | Yes | Buyer ID |
| `outRequestNo` | body | string (1-128) | Yes | Idempotency key — generate once, persist, reuse on retries |
| `skuId` | body | string (1-128) | No | Tier ID. Pass it on every order: when omitted the order carries no tier (`skuId`, `billingMode`, `quotedAmount` and `chargingOption` come back null), and the platform accepts that even for multi-tier products |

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

## Query a purchase

`GET /api/v1/cloud/vibe-pay/purchase/query?outRequestNo=...` (scope `cloud:vibe-pay:purchase-query`)

Returns the order with its current payment status. An order that is not yet confirmed is checked with Alipay during this call. Poll every 15 s or more.

Parameters (query):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outRequestNo` | query | string | Yes | The request number used to create the purchase |

Response:

| Field | Type | Description |
|---|---|---|
| `id` | string | Record ID |
| `appId` | string | Internal ID of the app or project the key belongs to |
| `orderNo` | string | Platform order number |
| `outRequestNo` | string | Merchant request number |
| `outProductId` | string | Product ID |
| `skuId` / `billingMode` | string \| null | Purchased tier and product type |
| `quotedAmount` / `paidAmount` | string \| null | Quoted / actually paid amount |
| `currency` | string \| null | `CNY` |
| `entryStatus` | `READY` \| `EXPIRED` \| `FAILED` \| `UNKNOWN` | `EXPIRED`: the link is dead — stop polling and create a new order |
| `paymentStatus` | `PAID` \| `REFUNDED` \| `UNKNOWN` | Confirmed by Alipay; `UNKNOWN` = not confirmed yet, not unpaid. Refund status is not synced yet |
| `paymentCheckedAt` / `paymentStatusSource` | string \| null | Last Alipay check time and its source (`ALIPAY_QUERY`) |
| `tradeNo` | string \| null | Alipay trade number |
| `purchaseUrl` | string \| null | Payment link |
| `purchaseQrCode` | string \| null | QR image URL — use directly as `<img src>`, do not re-encode |
| `chargingOption` | ChargingOption \| null | The tier purchased |
| `expireTime` / `paidAt` | string \| null | Expiry and payment time |
| `createdAt` / `updatedAt` | string | Record timestamps |

## Query quota balance

`POST /api/v1/cloud/vibe-pay/quota/query` (scope `cloud:vibe-pay:quota-query`)

Balance of a quota pack for one buyer. The query does not reserve quota; after payment, poll it until `remaining` exceeds the baseline recorded before the purchase.

Parameters (body):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | Product ID |
| `buyerId` | body | string (1-256) | Yes | Buyer ID |

Response:

| Field | Type | Description |
|---|---|---|
| `quotaUnit` | `COUNT` \| `POINT` | Unit |
| `total` / `used` / `remaining` | number | Granted / consumed / remaining |
| `asOfTime` | string | Time of the balance |

## Verify quota (deduct)

`POST /api/v1/cloud/vibe-pay/quota/verify` (scope `cloud:vibe-pay:quota-verify`)

Atomically deducts `amount` from the buyer's balance. Insufficient balance returns 429 `insufficient_quota`.

Parameters (body):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | Product ID |
| `buyerId` | body | string (1-256) | Yes | Buyer ID |
| `outRequestNo` | body | string (1-128) | Yes | Consumption idempotency key — reuse it for every retry of the same deduction |
| `amount` | body | integer (1-99999999) | Yes | Amount to deduct |
| `consumeReason` | body | string (1-256) | Yes | Reason, e.g. `下载《书名》` |

Response:

| Field | Type | Description |
|---|---|---|
| `action` | `VERIFY` | Operation |
| `consumeStatus` | `SUCCEEDED` \| `FAILED` \| `PROCESSING` | Deliver only on `SUCCEEDED`; call refresh on `PROCESSING` |
| `consumeOrderId` | string \| null | Upstream consumption order number |
| `consumed` | number | Amount actually deducted |
| `remaining` | number \| null | Balance after the deduction (at deduction time) — use `quota/query` for the current balance |
| `reasonCode` | string \| null | Reason when failed or processing |
| `updateTime` | string | Status time |

## Refresh quota verification

`POST /api/v1/cloud/vibe-pay/quota/refresh` (scope `cloud:vibe-pay:quota-refresh`)

Final status of a verify call, for recovery after `PROCESSING` or a timeout. Must reuse the verify call's `outRequestNo`; an unknown one returns 404. A `outProductId` or `buyerId` that differs from the original verify call returns 409.

Parameters (body):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | Product ID |
| `buyerId` | body | string (1-256) | Yes | Buyer ID |
| `outRequestNo` | body | string (1-128) | Yes | The request number used by the verify call being refreshed |

Response: same shape as verify, with `action = REFRESH` (or `VERIFY` when the original verification is still what is reported).

## Capabilities

`GET /api/v1/cloud/vibe-pay/capabilities` (scope `cloud:vibe-pay:capabilities-query`)

Capability switches and platform limitations; call it once during integration to detect what is available. The key's rate limits are in [Query quotas](index.md#query-quotas).

| Field | Type | Description |
|---|---|---|
| `apiVersion` | string | API version (`1.0`) |
| `providerConfigured` | boolean | Whether Alipay is configured |
| `capabilities` | object | `purchaseConsult`, `purchase`, `purchaseRequestQuery`, `entitlementQuery`, `consumption`, `consumptionQuery` — each a boolean (there is no product-list switch: the service key never lists products) |
| `limitations` | string[] | Platform limitations in plain text |

## Support product discovery

Use the [available tools](index.md#cli-and-access) for the bound app. If the host advertises `app_services` with `vibe_pay_list_products`, use it with the verified `publicId`. Otherwise use an advertised inventory tool or the [read-only OpenAPI endpoint](#console-list-products). Treat workspace results as provisional until checked for the target app. Check any saved `outProductId` first, then match product name and purpose. Include inactive products and check all relevant pages before concluding there is no match.

| Result | Agent action |
|---|---|
| Missing authorization, 401/403, network error, unexpected response or relevant `queryFailed: true` | Resolve [access](index.md#cli-and-access) or retry the failed read. Do not create a replacement while product identity or status is unknown. |
| No relevant product | Follow [creation and recovery](#create-or-resume-a-product). Never bind an unrelated product just because it is the only one. |
| Multiple plausible matches | Ask for a choice by name, price and billing mode. Do not ask for internal IDs. |
| Product exists but is not enabled | Resume that product using its ID. Explain the returned `reasonMessage` and provide the owner's configuration step or pending status. |
| Enabled but no suitable tier | Point the owner to the product's pricing settings. Do not invent a local price. |
| Enabled and suitable | Verify the requested billing mode, actual SKU, CNY price and application access. Follow the [binding checks](#verify-the-binding) below. |

## Create or resume a product

For a new product, first confirm no match, the intended name and billing mode, and authorization for creation. A request to inspect inventory is read-only. Check the current tool schema for **creation**, independently of list access. If a prior request or product ID exists, reconcile it first.

- **Host creation available.** For a host advertising `app_services(action="vibe_pay_create_product")`, use its verified app identity. Before submitting, persist a new product-specific UUID as `requestId` in the host's product record (for example `weavefox.json.vibePay.products[]`). Pass `publicId` and a `product` containing `requestId`, `productName` and the agreed `pricingModeList`. For one-time support the list is `[{"billingMode":"ONE_TIME"}]`. The owner sets prices in the returned configuration flow. Do not send a price, owner ID or invented product ID.
- **Interrupted creation.** Merge the returned `outProductId` into the same record. After timeout or conflict, recheck inventory and reconcile the original request. Only retry the same creation with the same request ID and parameters when supported. Do not issue another create through a different channel. If the ID is known, resume configuration instead.
- **Existing product.** Use the provider's configuration entry or, if advertised, `vibe_pay_resume_configuration` with the same `publicId` and `outProductId`. Share the returned setup link only with the owner. Never publish configuration links or merchant QR codes in checkout.
- **No creation tool.** The public inventory endpoint below is read-only. Use the console prompt only if the product is missing and no authorized creation operation exists. Adapt the wording to the agreed billing mode.

> 建议用 VibePay 收取一次性赞赏，内容继续免费。请到 [我的商品](https://www.weavefox.cn/vibe-pay/mine/products) 添加赞赏商品，选择一次性买断，设置金额，完成支付宝配置并上架。完成后告诉我“配置好了”，我会重新查询并接入，无需提供收款码。

## Verify the binding

On “配置好了”, query the same product using `vibe_pay_query_product` if advertised, otherwise refresh the authorized inventory. Verify `capabilityStatus = ENABLED` and an appropriate `chargingOptions` entry before offering payment. Product creation, merchant setup and app authorization are separate steps.

- **Host-managed app.** If `app_services` uses `productIds` for `enable`, read the current service binding with `list` first. The supplied list replaces the current scope. Preserve existing authorized IDs when adding the selected product, skip unchanged writes and verify the result. If current scope is unknown, resolve it before writing.
- **Standalone Solo.** Merge only the selected verified tiers into the existing [project binding](core/project-binding.md). Preserve unrelated products, hosting and function IDs. Use the injected app service key on Pages. A project key from [项目管理](https://www.weavefox.cn/vibe-pay/mine/api-key) is an option for an independent server, never a prerequisite for Pages.

Verify the effective offer through the application's runtime. Report the actual product, price and outstanding steps. Rebuild affected components after a tier change and publish only when requested.

## Console: list products

`GET /api/open/v1/cloud/vibe-pay/products` (scope `mcp:apps:read`, management key)

This management endpoint lists products and tiers even before the service is enabled for the app. A failed list request does not imply an empty inventory. For missing or inactive products, follow [creation and recovery](#create-or-resume-a-product).

Parameters (query):

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `publicId` | query | string | No | Omit = your workspace products plus your personal products, across apps; given = the products that app can sell (its workspace products plus the app owner's personal products). Only the app owner may read an app's products: a read-only collaborator gets 403; an unknown or inaccessible app, or a project ID given instead of an app ID, → 404 |

Response `{ products: Product[] }`:

| Field | Type | Description |
|---|---|---|
| `outProductId` | string | Product ID; used in every data-plane call and recorded in `launch.config.json` |
| `productName` / `productIconUrl` | string | Display name; `productIconUrl` only when the product has an icon |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| `NOT_CONFIGURED` \| `CONFIGURING` \| `PENDING` \| `ACTION_REQUIRED` \| `TERMINATED` | Whether the product can be sold; only `ENABLED` products may be offered |
| `statusVersion` | number | Increments when the product state changes |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | Buy-once / time pack / quota pack |
| `quotaUnit` | `COUNT` \| `POINT` | Quota packs only |
| `reasonMessage` | string | Why the product is not sellable; absent for `ENABLED` products |
| `chargingOptions[]` | ChargingOption[] | Pricing tiers, see the table below |
| `configurationUrl` | string | Only on products whose `capabilityStatus` is not `ENABLED`: the Alipay setup page the owner must complete before the product can be sold |

ChargingOption (also returned by `purchase/consult`):

| Field | Type | Description |
|---|---|---|
| `skuId` | string | Tier ID; pass it as `skuId` when creating a purchase (optional for single-tier products) and record it in `launch.config.json` |
| `planId` | string | Upstream plan ID |
| `displayName` | string | Tier name |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | Same values as the product |
| `price` | string | Price in yuan, e.g. `"0.10"` |
| `currency` | string | `CNY` |
| `priceVersion` | number | Price version |
| `entitlementRule` | string | `PERPETUAL` / `FIXED_DURATION` / `QUOTA` |
| `durationPeriod` | `WEEK` \| `MONTH` \| `QUARTER` \| `YEAR` | Duration packs only |
| `quotaUnit` / `quotaAmount` | `COUNT` \| `POINT` / number | Quota packs only: unit and included quantity |

Example:

```json
{
  "products": [
    {
      "outProductId": "55cc3f91-…",
      "productName": "云谌的电子书",
      "capabilityStatus": "ENABLED",
      "statusVersion": 3,
      "billingMode": "QUANTITY",
      "quotaUnit": "COUNT",
      "reasonMessage": null,
      "chargingOptions": [
        { "skuId": "S0806000220889805", "planId": "PI0806000220884985", "displayName": "体验", "billingMode": "QUANTITY", "price": "0.10", "currency": "CNY", "priceVersion": 1, "entitlementRule": "QUOTA", "quotaUnit": "COUNT", "quotaAmount": 10 }
      ]
    }
  ]
}
```

For standalone Solo, record the products and tiers in [`launch.config.json`](core/project-binding.md) under the backend entry's `config.vibePay.products`. The runtime cannot list products, so each entry carries the `outProductId`, its `billingMode`, and the tiers (`skuId` plus display name and price) the app may offer:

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

## Payment rules

- **`buyerId`** is the app's stable buyer ID (1–256 chars). Orders and quota belong to it, so the same buyer must always get the same value. Recommended: integrate Agentbase (Appwrite) login and use the logged-in user's ID, injected as `x-appwrite-user-id` in the function. Without login, a browser-generated ID is acceptable: generate a UUID once, persist it in the browser (for example `localStorage`), and send it with every request — it must be unique per browser and stable across reloads, and clearing browser data loses the purchases tied to it.
- **`outRequestNo`** is the idempotency key (1–128 chars). Generate it once per new purchase and persist it (orders table or the client's pending-order state); every retry of the same purchase reuses it. Reusing it with different parameters returns 409.
- **Payment status comes from `purchase/query` only.** `paymentStatus = PAID` is set once the platform confirms the payment with Alipay; there is no callback. `UNKNOWN` means *not confirmed yet*, not unpaid: never tell the user to pay again. When `entryStatus = EXPIRED` the payment link is dead — stop polling and create a new order with a new `outRequestNo`.
- **Polling**: query every 15 s or more, for at most 10 minutes (the payment link is valid for about 30 minutes). If the order is still `UNKNOWN` after 10 minutes, tell the user the result is still processing and let them check later; do not report a failure. The static frontend drives this loop through the function with `queryPurchase`; the SDK's `waitForPayment` polls for up to 10 minutes and does not fit a cloud function's timeout.
- **Rate limits**: every data-plane call is rate limited per key; a burst of parallel calls returns 429 `rate_limit_error`. Issue calls one at a time and cache answers that cannot change (an entitlement or a successful deduction).
- **Quota packs**: do not call `purchase/consult` (it returns 400). Before creating the order, record `queryQuota().remaining` as the baseline; after `PAID`, poll `queryQuota` until `remaining` is above the baseline — that confirms the quota arrived.
- **One-time / duration packs**: after `PAID`, call `purchase/consult`; `decision = ALLOW` means the entitlement is active and the product may be delivered.
- **Quota delivery**: deduct at delivery time with `quota/verify`. Deliver only when `consumeStatus = SUCCEEDED`; when it is `PROCESSING`, call `quota/refresh` with the same `outRequestNo` until it settles. Insufficient balance is HTTP 429 `insufficient_quota`.
- Products, tiers and prices come from the console product list captured in `launch.config.json` at build time; the service key cannot fetch them. Validate the browser-sent `outProductId` / `skuId` against that whitelist and never accept an amount or product from the browser.

## Errors

| HTTP | `error.type` | `error.code` | What to do |
|---|---|---|---|
| 400 | `invalid_request_error` | — | Fix the parameters; consult on a quota pack also lands here |
| 401 | `authentication_error` | — | Key missing, invalid, or reset; also when a management key is used on a data-plane call |
| 403 | `permission_error` / `service_disabled` | — | Service not enabled for the app, app dormant, temporarily disabled by the platform, or a workspace key used instead of an app/project-bound key |
| 404 | `not_found_error` / `cloud_service_error` | — | `not_found_error`: order or consumption record does not exist. `cloud_service_error`: `outProductId` unknown to this key (consult, create and every quota call check it before anything else), or a `quota/refresh` request number that was never verified |
| 409 | `invalid_request_error` | — | `outRequestNo` reused with different parameters, or `quota/refresh` called with an `outProductId` / `buyerId` other than the original verify — use the original parameters or a new number |
| 429 | `rate_limit_error` | — | Per-key rate limit reached — back off and retry |
| 429 | `insufficient_quota` | — | Balance insufficient, or the monthly call quota is exhausted |
| 502 | `cloud_service_error` | `upstream_error` | Alipay upstream failure — retry with the same `outRequestNo`. Also returned for an unknown `skuId` (`ILLEGAL_PARAMETERS`): fix the tier, do not retry |
| 504 | `cloud_service_error` | `upstream_timeout` | Alipay timeout — retry with the same `outRequestNo` |

Time fields are ISO 8601 strings or `yyyy-MM-dd HH:mm:ss`; use the returned value as-is.

## Scenarios

- Paid digital content, memberships, usage packs, and point packs
- Purchase flow: console product list → `purchase/consult` → `purchase/create` → `purchase/query` polling
- Quota flow: `quota/query` → server-side `quota/verify` → `quota/refresh` when the result is `PROCESSING`
