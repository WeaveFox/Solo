# vibe-pay — Vibe Pay payments

Sell products through Vibe Pay: list products, consult purchase decisions, create and query purchase orders, query and consume quota, and inspect capabilities.

Data-plane calls use `Authorization: Bearer <project key>`. The key must be bound to an app/project (`sk-wf-app-v1-…`); a workspace key is rejected with 403. Call these endpoints from an Agentbase cloud function using the injected `WEAVEFOX_API_KEY`; never expose the key to browser code. Error shape: [index.md](index.md).

No Weaver SDK is available for `vibe-pay` yet — use the raw HTTP contract below.

## List products

`GET /api/v1/cloud/vibe-pay/products` (scope `cloud:vibe-pay:list-products`)

Returns the products initialized for the current workspace/user. Products whose upstream query fails are omitted.

Response:

| Field | Type | Description |
|---|---|---|
| `products` | Product[] | Product list |

Product fields:

| Field | Type | Description |
|---|---|---|
| `outProductId` | string | Product ID |
| `productName` | string | Product name |
| `productIconUrl` | string? | Product image URL |
| `capabilityStatus` | string | `NOT_CONFIGURED` / `CONFIGURING` / `PENDING` / `ACTION_REQUIRED` / `ENABLED` / `DISABLED` / `TERMINATED` |
| `statusVersion` | number? | Product status version |
| `billingMode` | string? | `ONE_TIME` / `ONE_TIME_DURATION` / `QUANTITY` |
| `quotaUnit` | string? | `COUNT` / `POINT` (quota products only) |
| `reasonMessage` | string? | Reason when the product is not enabled |
| `chargingOptions` | ChargingOption[] | Sellable SKUs |

ChargingOption fields: `skuId`, `planId`, `displayName`, `billingMode`, `price`, `currency`, `priceVersion`, `entitlementRule` (`PERPETUAL` / `FIXED_DURATION` / `QUOTA`), and optional `durationPeriod` (`WEEK` / `MONTH` / `QUARTER` / `YEAR`), `quotaUnit`, `quotaAmount`.

## Consult purchase

`POST /api/v1/cloud/vibe-pay/purchase/consult` (scope `cloud:vibe-pay:purchase-consult`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string | Yes | Product ID |
| `buyerId` | body | string | Yes | Stable buyer ID within the app |

Response:

| Field | Type | Description |
|---|---|---|
| `decision` | string | `ALLOW` / `PURCHASE_REQUIRED` / `DENY` |
| `reasonCode` | string? | Reason when denied or restricted |
| `validFrom` | string? | Entitlement start time (ISO 8601) |
| `validUntil` | string? | Entitlement end time (ISO 8601) |
| `productName` | string? | Product name |
| `productIconUrl` | string? | Product image URL |
| `capabilityStatus` | string | Product capability status |
| `chargingOptions` | ChargingOption[] | Sellable SKUs |
| `purchaseUrl` | string? | Payment page URL |
| `purchaseQrCode` | string? | Payment QR code image URL |

## Create purchase

`POST /api/v1/cloud/vibe-pay/purchase/create` (scope `cloud:vibe-pay:purchase-create`)

Idempotent by `outRequestNo`: retrying the same request returns the existing order; reusing the same `outRequestNo` with different parameters returns 409.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outRequestNo` | body | string | Yes | Caller-generated idempotency key (≤ 128 chars) |
| `outProductId` | body | string | Yes | Product ID |
| `buyerId` | body | string | Yes | Stable buyer ID within the app |
| `skuId` | body | string | No | SKU from `chargingOptions` |

Response:

| Field | Type | Description |
|---|---|---|
| `orderNo` | string | Order number |
| `purchaseUrl` | string \| null | Payment page URL |
| `purchaseQrCode` | string \| null | Payment QR code image URL |
| `expireTime` | string \| null | Order expiry time (ISO 8601) |
| `chargingOption` | ChargingOption | Selected SKU |
| `paymentStatus` | string | `PENDING` / `PAID` / `REFUNDED` / `UNKNOWN` |

## Query purchase

`GET /api/v1/cloud/vibe-pay/purchase/query?outRequestNo=<outRequestNo>` (scope `cloud:vibe-pay:purchase-query`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outRequestNo` | query | string | Yes | Request number used in `purchase/create` |

Returns the stored order (404 if not found): `id`, `orderNo`, `appId`, `outRequestNo`, `outProductId`, `buyerKey`, `skuId`, `billingMode`, `quotedAmount`, `paidAmount`, `currency`, `entryStatus`, `paymentStatus`, `tradeNo`, `paymentCheckedAt`, `paymentStatusSource`, `purchaseUrl`, `purchaseQrCode`, `chargingOption`, `expireTime`, `paidAt`, `createdAt`, `updatedAt`.

## Query quota

`POST /api/v1/cloud/vibe-pay/quota/query` (scope `cloud:vibe-pay:quota-query`)

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outProductId` | body | string | Yes | Product ID |
| `buyerId` | body | string | Yes | Stable buyer ID within the app |

Response:

| Field | Type | Description |
|---|---|---|
| `quotaUnit` | string | `COUNT` / `POINT` |
| `total` | number | Total quota |
| `used` | number | Used quota |
| `remaining` | number | Remaining quota |
| `asOfTime` | string | Snapshot time (ISO 8601) |

## Verify quota

`POST /api/v1/cloud/vibe-pay/quota/verify` (scope `cloud:vibe-pay:quota-verify`)

Idempotent by `outRequestNo`: retrying the same request returns the stored result; reusing the same `outRequestNo` with different parameters returns 409.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outRequestNo` | body | string | Yes | Caller-generated idempotency key (≤ 128 chars) |
| `outProductId` | body | string | Yes | Product ID |
| `buyerId` | body | string | Yes | Stable buyer ID within the app |
| `amount` | body | number | Yes | Positive integer |
| `consumeReason` | body | string | Yes | Short reason (≤ 256 chars) |

Response:

| Field | Type | Description |
|---|---|---|
| `action` | string | `VERIFY` / `REFRESH` |
| `consumeStatus` | string | `SUCCEEDED` / `FAILED` / `PROCESSING` |
| `consumeOrderId` | string \| null | Consumption order ID |
| `consumed` | number | Consumed amount |
| `remaining` | number \| null | Remaining quota |
| `reasonCode` | string \| null | Failure or processing reason |
| `updateTime` | string | Update time (ISO 8601) |

## Refresh quota verification

`POST /api/v1/cloud/vibe-pay/quota/refresh` (scope `cloud:vibe-pay:quota-refresh`)

Queries the result of an existing verification request; returns 404 if the original request does not exist.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `outRequestNo` | body | string | Yes | Request number used in `quota/verify` |
| `outProductId` | body | string | Yes | Product ID |
| `buyerId` | body | string | Yes | Stable buyer ID within the app |

Response has the same fields as `quota/verify`.

## Capabilities

`GET /api/v1/cloud/vibe-pay/capabilities` (scope `cloud:vibe-pay:capabilities-query`)

Returns `apiVersion`, `providerConfigured`, a `capabilities` map, and `limitations` strings describing unsupported operations (order/consumption lists, refunds, webhooks, automatic renewal, consumption reversal).

## Errors

- Missing/invalid parameters → 400
- Workspace key instead of app-bound project key → 403
- Service not enabled, missing scope, or temporarily disabled → 403
- Product/order/consumption not found → 404
- Idempotency key reused with different parameters → 409
- Rate limited or monthly quota exhausted → 429
- Upstream Vibe Pay failure → 502; upstream timeout → 504

## Scenarios

- Paid digital content, memberships, usage packs, and point packs
- Purchase flow: `products` → `purchase/consult` → `purchase/create` → `purchase/query` polling
- Quota flow: `quota/query` → server-side `quota/verify` → `quota/refresh` when result is `PROCESSING`
