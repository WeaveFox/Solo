# vibe-pay — Alipay 产品支付（Vibe Pay）

通过 Alipay 销售产品：创建购买订单、确认支付、消耗配额包。数据面调用（`/api/v1/cloud/vibe-pay/*`）使用 `Authorization: Bearer <service key>`；控制台产品列表（`/api/open/v1/cloud/vibe-pay/products`）使用带 `mcp:apps:read` 的管理密钥。错误结构：[index.md](index.md)。

两把密钥，按用途划分——模式与 [oss.md](oss.md) 相同：

- **服务密钥**（`WEAVEFOX_API_KEY`，注入 Agentbase 云函数）：即**数据面**——consult、购买、订单查询、配额查询/校验/刷新。它只能对应用已经知道的产品执行操作，并且**不能列出产品**。
- **管理密钥**：即**控制台产品列表**——构建期发现产品与档位；它不能购买或消耗。管理密钥本身见 [index.md](index.md#前置条件)。

产品在**构建应用时一次性发现**：用控制台端点列出它们，并把应用销售的内容记录到 `launch.config.json`（参见[控制台：列出产品](#控制台列出产品)）；运行中的应用从不列出产品。档位或价格变化时，重新运行发现流程并重新构建。

三种产品类型，按 `billingMode` 区分：

| `billingMode` | 含义 | `PAID` 之后 |
|---|---|---|
| `ONE_TIME` | 一次购买，永久有效 | `purchase/consult` 返回 `decision = ALLOW` |
| `ONE_TIME_DURATION` | 限时包（`durationPeriod`） | `purchase/consult` 在 `validFrom` / `validUntil` 范围内返回 `decision = ALLOW` |
| `QUANTITY` | 配额包（`quotaUnit` 单位的 `quotaAmount`）：按使用扣减的余额 | `quota/query` 余额上升；用 `quota/verify` 扣减 |

## Solo SDK（推荐）

为应用启用 `vibe-pay`（[index.md](index.md#启用--停用服务)），然后在 Agentbase 云函数内使用 `@weavefox/solo` 的 `createVibePay()`。它读取平台注入的 `WEAVEFOX_API_KEY`；不要在 `envVars` 或 `secretVarNames` 中配置它，也不要从浏览器调用 Vibe Pay——静态 Pages 输出不含任何密钥。服务密钥必须绑定到应用/项目（来自 https://www.weavefox.cn/vibe-pay/mine/api-key 的项目密钥，或应用密钥）；工作区密钥会被以 403 拒绝。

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

| 方法 | 端点 |
|---|---|
| `consultPurchase({ outProductId, buyerId })` | `POST /purchase/consult` |
| `createPurchase({ outProductId, buyerId, outRequestNo, skuId? })` | `POST /purchase/create` |
| `queryPurchase(outRequestNo)` | `GET /purchase/query` |
| `queryQuota({ outProductId, buyerId })` | `POST /quota/query` |
| `verifyQuota({ outProductId, buyerId, outRequestNo, amount, consumeReason })` | `POST /quota/verify` |
| `refreshQuota({ outProductId, buyerId, outRequestNo })` | `POST /quota/refresh` |
| `getCapabilities()` | `GET /capabilities` |
| `waitForPayment(outRequestNo, { intervalMs = 15000, timeoutMs = 600000, signal? })` | 轮询 `queryPurchase` 最长 10 分钟——比云函数的超时更长，因此由前端执行轮询 |

失败的 HTTP 请求抛出 `CloudError`，携带 `status` 与平台的 `code`（无 `code` 时为错误的 `type`）。`waitForPayment` 在 `paymentStatus = PAID` 时成功返回订单；否则抛出 `VibePayPaymentError`，`reason` 为 `EXPIRED`、`FAILED`（订单的 `entryStatus`）、`REFUNDED`（订单的 `paymentStatus`）或 `TIMEOUT`，最后一次看到的订单在 `order` 中。轮询期间的瞬时失败（429 `rate_limit_error`、502/503/504、网络错误）会重试直到超时；任何其他错误立即抛出。按 `status` / `code` / `reason` 分支，绝不按消息文本分支。输入会在发出任何请求之前按平台限制校验（`buyerId`、`outRequestNo`、`skuId`、`consumeReason` 的长度；`amount` 为 1–99999999 的整数）；无效输入抛出 `TypeError`。

应用有登录时，买家 ID 就是登录用户的 ID：使用 Agentbase（Appwrite）鉴权时，平台将其注入为 `x-appwrite-user-id`，云函数从请求头读取——绝不从 body 字段读取。无登录的应用可以改为在浏览器生成买家 ID（参见[支付规则](#支付规则)）；此时前端随每个请求发送它，云函数原样透传。一次消耗的 `outRequestNo` 对每次交付固定（例如 `${orderOutRequestNo}-consume`），因此重试不会重复扣减。静态前端通过云函数创建订单，把 `outRequestNo` 保存到订单落定为止，并每 15 s 轮询一次。首次尝试直接调用 `purchase/create`——不要先查询：新订单号尚不存在，查询只会得到 404；页面重载后，把已保存的号码再次传给 `purchase/create`（返回既有订单），或传给 `purchase/query`。只要还有一个号码仍在进行中，就绝不生成新号码。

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

## 咨询购买

`POST /api/v1/cloud/vibe-pay/purchase/consult`（scope `cloud:vibe-pay:purchase-consult`）

一次性产品与限时产品的访问决策。配额包返回 400 `invalid_request_error`——改用配额余额。

参数（body；未知字段以 400 拒绝）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | 产品 ID |
| `buyerId` | body | string (1-256) | Yes | 买家 ID |

响应（除 `decision`、`capabilityStatus` 和 `chargingOptions` 外，其余字段可能缺失）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `decision` | `ALLOW` \| `PURCHASE_REQUIRED` \| `DENY` | `ALLOW`：权益已生效；`PURCHASE_REQUIRED`：展示购买入口；`DENY`：拒绝 |
| `reasonCode` | string | 决策原因，例如 `NO_ENTITLEMENT` |
| `validFrom` / `validUntil` | string \| null | 权益生效窗口 |
| `productName` / `productIconUrl` | string | 产品展示信息 |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| … | 产品状态 |
| `chargingOptions[]` | ChargingOption[] | 定价档位——与[控制台：列出产品](#控制台列出产品)中的结构相同 |
| `purchaseUrl` / `purchaseQrCode` | string | 支付链接与二维码图片，可直接使用 |

## 创建购买

`POST /api/v1/cloud/vibe-pay/purchase/create`（scope `cloud:vibe-pay:purchase-create`）

为单个档位创建 Alipay 订单。相同的 `outRequestNo` 返回原订单；相同 `outRequestNo` 搭配不同参数返回 409。

参数（body）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | 产品 ID |
| `buyerId` | body | string (1-256) | Yes | 买家 ID |
| `outRequestNo` | body | string (1-128) | Yes | 幂等键——生成一次、持久保存、重试时复用 |
| `skuId` | body | string (1-128) | No | 档位 ID。每个订单都传入：省略时订单不带档位（`skuId`、`billingMode`、`quotedAmount` 和 `chargingOption` 返回 null），且平台对多档位产品也接受这种做法 |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `orderNo` | string | 平台订单号（`vp_` + 32 个十六进制字符） |
| `outRequestNo` | string | 请求号的回显 |
| `purchaseUrl` | string \| null | Alipay 支付链接 |
| `purchaseQrCode` | string \| null | 二维码图片 URL——直接用作 `<img src>`，不要重新编码 |
| `expireTime` | string \| null | 支付链接的过期时间（约 30 分钟） |
| `paymentStatus` | `PAID` \| `REFUNDED` \| `UNKNOWN` | 创建时为 `UNKNOWN`；用查询端点确认 |
| `chargingOption` | ChargingOption \| null | 购买的档位；订单创建时未带 `skuId` 则为 `null` |

## 查询购买

`GET /api/v1/cloud/vibe-pay/purchase/query?outRequestNo=...`（scope `cloud:vibe-pay:purchase-query`）

返回订单及其当前支付状态。尚未确认的订单会在本次调用期间向 Alipay 核实。每 15 s 或更长间隔轮询。

参数（query）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outRequestNo` | query | string | Yes | 创建购买时使用的请求号 |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 记录 ID |
| `appId` | string | 密钥所属应用或项目的内部 ID |
| `orderNo` | string | 平台订单号 |
| `outRequestNo` | string | 商户请求号 |
| `outProductId` | string | 产品 ID |
| `skuId` / `billingMode` | string \| null | 购买的档位与产品类型 |
| `quotedAmount` / `paidAmount` | string \| null | 报价 / 实际支付金额 |
| `currency` | string \| null | `CNY` |
| `entryStatus` | `READY` \| `EXPIRED` \| `FAILED` \| `UNKNOWN` | `EXPIRED`：链接已失效——停止轮询并创建新订单 |
| `paymentStatus` | `PAID` \| `REFUNDED` \| `UNKNOWN` | 由 Alipay 确认；`UNKNOWN` = 尚未确认，不是未支付。退款状态尚未同步 |
| `paymentCheckedAt` / `paymentStatusSource` | string \| null | 最近一次 Alipay 核实时间及其来源（`ALIPAY_QUERY`） |
| `tradeNo` | string \| null | Alipay 交易号 |
| `purchaseUrl` | string \| null | 支付链接 |
| `purchaseQrCode` | string \| null | 二维码图片 URL——直接用作 `<img src>`，不要重新编码 |
| `chargingOption` | ChargingOption \| null | 购买的档位 |
| `expireTime` / `paidAt` | string \| null | 过期时间与支付时间 |
| `createdAt` / `updatedAt` | string | 记录的时间戳 |

## 查询配额余额

`POST /api/v1/cloud/vibe-pay/quota/query`（scope `cloud:vibe-pay:quota-query`）

单个买家的配额包余额。该查询不会预留配额；支付后轮询它，直到 `remaining` 超过购买前记录的基线。

参数（body）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | 产品 ID |
| `buyerId` | body | string (1-256) | Yes | 买家 ID |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `quotaUnit` | `COUNT` \| `POINT` | 单位 |
| `total` / `used` / `remaining` | number | 已发放 / 已消耗 / 剩余 |
| `asOfTime` | string | 余额对应的时间 |

## 校验配额（扣减）

`POST /api/v1/cloud/vibe-pay/quota/verify`（scope `cloud:vibe-pay:quota-verify`）

从买家余额原子性地扣减 `amount`。余额不足返回 429 `insufficient_quota`。

参数（body）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | 产品 ID |
| `buyerId` | body | string (1-256) | Yes | 买家 ID |
| `outRequestNo` | body | string (1-128) | Yes | 消耗幂等键——同一扣减的每次重试都复用它 |
| `amount` | body | integer (1-99999999) | Yes | 要扣减的数量 |
| `consumeReason` | body | string (1-256) | Yes | 原因，例如 `下载《书名》` |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `action` | `VERIFY` | 操作 |
| `consumeStatus` | `SUCCEEDED` \| `FAILED` \| `PROCESSING` | 仅在 `SUCCEEDED` 时交付；`PROCESSING` 时调用 refresh |
| `consumeOrderId` | string \| null | 上游消耗订单号 |
| `consumed` | number | 实际扣减的数量 |
| `remaining` | number \| null | 扣减后的余额（扣减时点的值）——当前余额用 `quota/query` 查询 |
| `reasonCode` | string \| null | 失败或处理中时的原因 |
| `updateTime` | string | 状态时间 |

## 刷新配额校验

`POST /api/v1/cloud/vibe-pay/quota/refresh`（scope `cloud:vibe-pay:quota-refresh`）

verify 调用的最终状态，用于 `PROCESSING` 或超时后的恢复。必须复用 verify 调用的 `outRequestNo`；未知的号码返回 404。`outProductId` 或 `buyerId` 与原 verify 调用不一致时返回 409。

参数（body）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `outProductId` | body | string (1-128) | Yes | 产品 ID |
| `buyerId` | body | string (1-256) | Yes | 买家 ID |
| `outRequestNo` | body | string (1-128) | Yes | 被刷新的 verify 调用使用的请求号 |

响应：与 verify 相同的结构，`action = REFRESH`（上报的仍是原校验结果时为 `VERIFY`）。

## 能力

`GET /api/v1/cloud/vibe-pay/capabilities`（scope `cloud:vibe-pay:capabilities-query`）

能力开关与平台限制；集成期间调用一次，探测有哪些可用能力。密钥的速率限制见[查询配额](index.md#查询配额)。

| 字段 | 类型 | 说明 |
|---|---|---|
| `apiVersion` | string | API 版本（`1.0`） |
| `providerConfigured` | boolean | Alipay 是否已配置 |
| `capabilities` | object | `purchaseConsult`、`purchase`、`purchaseRequestQuery`、`entitlementQuery`、`consumption`、`consumptionQuery`——每个都是 boolean（没有产品列表开关：服务密钥从不列出产品） |
| `limitations` | string[] | 平台限制的纯文本描述 |

## 控制台：列出产品

`GET /api/open/v1/cloud/vibe-pay/products`（scope `mcp:apps:read`，管理密钥）

列出可销售的产品与档位——唯一的产品列表；数据面没有对应的端点。只读，且无论服务是否为该应用启用都可用。它是开发期调用：绝不在前端代码中携带管理密钥。用 `productName` 将用户的请求匹配到产品；只有 `capabilityStatus = ENABLED` 的产品可以销售。产品**不是**通过 API 创建的——没有匹配项时，让所有者在 WeaveFox 控制台（https://www.weavefox.cn/vibe-pay/mine/products）创建它，并从下一次列表调用中取到；尚未 `ENABLED` 的产品会返回一个 `configurationUrl`，用于完成 Alipay 配置。

参数（query）：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | query | string | No | 省略 = 你的工作区产品加上你的个人产品，跨应用；给定 = 该应用可销售的产品（其工作区产品加上应用所有者的个人产品）。只有应用所有者能读取应用的产品：只读协作者得到 403；未知或不可访问的应用，或传入项目 ID 而非应用 ID，→ 404 |

响应 `{ products: Product[] }`：

| 字段 | 类型 | 说明 |
|---|---|---|
| `outProductId` | string | 产品 ID；用于每个数据面调用，并记录在 `launch.config.json` 中 |
| `productName` / `productIconUrl` | string | 展示名称；`productIconUrl` 仅当产品有图标时返回 |
| `capabilityStatus` | `ENABLED` \| `DISABLED` \| `NOT_CONFIGURED` \| `CONFIGURING` \| `PENDING` \| `ACTION_REQUIRED` \| `TERMINATED` | 产品能否销售；只可提供 `ENABLED` 的产品 |
| `statusVersion` | number | 产品状态变化时递增 |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | 一次购买 / 限时包 / 配额包 |
| `quotaUnit` | `COUNT` \| `POINT` | 仅配额包 |
| `reasonMessage` | string | 产品不可销售的原因；`ENABLED` 产品缺失该字段 |
| `chargingOptions[]` | ChargingOption[] | 定价档位，见下表 |
| `configurationUrl` | string | 仅出现在 `capabilityStatus` 不是 `ENABLED` 的产品上：所有者必须完成的 Alipay 配置页，完成后产品才能销售 |

ChargingOption（也由 `purchase/consult` 返回）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `skuId` | string | 档位 ID；创建购买时作为 `skuId` 传入（单档位产品可选），并记录在 `launch.config.json` 中 |
| `planId` | string | 上游 plan ID |
| `displayName` | string | 档位名称 |
| `billingMode` | `ONE_TIME` \| `ONE_TIME_DURATION` \| `QUANTITY` | 与产品相同的取值 |
| `price` | string | 以元为单位的价格，例如 `"0.10"` |
| `currency` | string | `CNY` |
| `priceVersion` | number | 价格版本 |
| `entitlementRule` | string | `PERPETUAL` / `FIXED_DURATION` / `QUOTA` |
| `durationPeriod` | `WEEK` \| `MONTH` \| `QUARTER` \| `YEAR` | 仅限时包 |
| `quotaUnit` / `quotaAmount` | `COUNT` \| `POINT` / number | 仅配额包：单位与包含的数量 |

示例：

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

把应用销售的产品与档位记录在 `launch.config.json` 中后端条目的 `config.vibePay.products` 下——不要记录在环境变量中（[project-binding.md](core/project-binding.md)）。运行时无法列出产品，因此每个条目携带 `outProductId`、其 `billingMode`，以及应用可提供的档位（`skuId` 加显示名称和价格）：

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

## 支付规则

- **`buyerId`** 是应用的稳定买家 ID（1–256 字符）。订单与配额归属它，因此同一买家必须始终使用相同的值。推荐做法：接入 Agentbase（Appwrite）登录，使用登录用户的 ID，由平台注入为云函数中的 `x-appwrite-user-id`。无登录时，浏览器生成的 ID 也可接受：生成一次 UUID，在浏览器中持久保存（例如 `localStorage`），并随每个请求发送——每个浏览器必须唯一，且跨刷新保持稳定；清除浏览器数据会丢失与其绑定的购买。
- **`outRequestNo`** 是幂等键（1–128 字符）。每笔新购买生成一次并持久保存（订单表或客户端的待处理订单状态）；同一购买的每次重试都复用它。搭配不同参数复用它返回 409。
- **支付状态仅来自 `purchase/query`。** `paymentStatus = PAID` 在平台与 Alipay 确认支付后置位；没有回调。`UNKNOWN` 表示*尚未确认*，不是未支付：绝不让用户再次支付。`entryStatus = EXPIRED` 时支付链接已失效——停止轮询，用新的 `outRequestNo` 创建新订单。
- **轮询**：每 15 s 或更长间隔查询一次，最长 10 分钟（支付链接有效期约 30 分钟）。10 分钟后订单仍为 `UNKNOWN` 时，告知用户结果仍在处理中，让用户稍后查看；不要报告失败。静态前端通过云函数用 `queryPurchase` 驱动该循环；SDK 的 `waitForPayment` 轮询最长 10 分钟，不适合云函数的超时。
- **速率限制**：数据面调用按应用与工作区两级限流；并行调用的突发会返回 429 `rate_limit_error`（响应带 `Retry-After`）。一次只发起一个调用，并缓存不会变化的答案（权益或成功的扣减）。
- **配额包**：不要调用 `purchase/consult`（它返回 400）。创建订单前，把 `queryQuota().remaining` 记录为基线；`PAID` 后轮询 `queryQuota`，直到 `remaining` 高于基线——即确认配额已到账。
- **一次性 / 限时包**：`PAID` 后调用 `purchase/consult`；`decision = ALLOW` 表示权益已生效，产品可以交付。
- **配额交付**：交付时用 `quota/verify` 扣减。仅在 `consumeStatus = SUCCEEDED` 时交付；为 `PROCESSING` 时，用相同的 `outRequestNo` 调用 `quota/refresh` 直到落定。余额不足为 HTTP 429 `insufficient_quota`。
- 产品、档位与价格来自构建时捕获到 `launch.config.json` 的控制台产品列表；服务密钥无法获取它们。用该白名单校验浏览器发来的 `outProductId` / `skuId`，绝不接受浏览器提供的金额或产品。

## 错误

| HTTP | `error.type` | `error.code` | 处理方式 |
|---|---|---|---|
| 400 | `invalid_request_error` | — | 修正参数；对配额包调用 consult 也会落到这里 |
| 401 | `authentication_error` | — | 密钥缺失、无效或已重置；管理密钥用于数据面调用时也是如此 |
| 403 | `permission_error` / `service_disabled` | — | 服务未为该应用启用、应用休眠、被平台临时停用，或使用工作区密钥而非绑定应用/项目的密钥 |
| 404 | `not_found_error` / `cloud_service_error` | — | `not_found_error`：订单或消耗记录不存在。`cloud_service_error`：该密钥不认识 `outProductId`（consult、create 与每个配额调用都会最先检查它），或 `quota/refresh` 的请求号从未被 verify 过 |
| 409 | `invalid_request_error` | — | `outRequestNo` 搭配不同参数复用，或 `quota/refresh` 使用的 `outProductId` / `buyerId` 与原 verify 不同——使用原参数或新号码 |
| 429 | `rate_limit_error` | — | 达到应用/工作区级速率限制——按响应头 `Retry-After` 退避后重试 |
| 429 | `insufficient_quota` | — | 余额不足，或月度调用配额已耗尽 |
| 502 | `cloud_service_error` | `upstream_error` | Alipay 上游失败——用相同的 `outRequestNo` 重试。未知的 `skuId`（`ILLEGAL_PARAMETERS`）也返回此错误：修正档位，不要重试 |
| 504 | `cloud_service_error` | `upstream_timeout` | Alipay 超时——用相同的 `outRequestNo` 重试 |

时间字段为 ISO 8601 字符串或 `yyyy-MM-dd HH:mm:ss`；按返回值原样使用。

## 场景

- 付费数字内容、会员、用量包与积分包
- 购买流程：控制台产品列表 → `purchase/consult` → `purchase/create` → `purchase/query` 轮询
- 配额流程：`quota/query` → 服务端 `quota/verify` → 结果为 `PROCESSING` 时 `quota/refresh`
