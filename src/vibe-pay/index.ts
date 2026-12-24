import { CloudError, createCloudClient } from '../utils/cloud';

const CAPABILITIES_PATH = '/vibe-pay/capabilities';
const CONSULT_PATH = '/vibe-pay/purchase/consult';
const CREATE_PATH = '/vibe-pay/purchase/create';
const QUERY_PATH = '/vibe-pay/purchase/query';
const QUOTA_QUERY_PATH = '/vibe-pay/quota/query';
const QUOTA_VERIFY_PATH = '/vibe-pay/quota/verify';
const QUOTA_REFRESH_PATH = '/vibe-pay/quota/refresh';

export type VibePayBillingMode = 'ONE_TIME' | 'ONE_TIME_DURATION' | 'QUANTITY';
export type VibePayCapabilityStatus =
  | 'ENABLED' | 'DISABLED' | 'NOT_CONFIGURED' | 'CONFIGURING' | 'PENDING' | 'ACTION_REQUIRED' | 'TERMINATED';
export type VibePayDurationPeriod = 'WEEK' | 'MONTH' | 'QUARTER' | 'YEAR';
export type VibePayQuotaUnit = 'COUNT' | 'POINT';
export type VibePayPaymentStatus = 'PAID' | 'REFUNDED' | 'UNKNOWN';
export type VibePayEntryStatus = 'READY' | 'EXPIRED' | 'FAILED' | 'UNKNOWN';
export type VibePayConsumeStatus = 'SUCCEEDED' | 'FAILED' | 'PROCESSING';

export interface VibePayChargingOption {
  skuId: string;
  planId: string;
  displayName: string;
  billingMode: VibePayBillingMode;
  /** Price in yuan, e.g. "0.10". */
  price: string;
  currency: string;
  priceVersion: number;
  /** Entitlement rule, e.g. PERPETUAL / QUOTA. */
  entitlementRule: string;
  /** Present on duration packs only. */
  durationPeriod?: VibePayDurationPeriod;
  /** Present on quota packs only. */
  quotaUnit?: VibePayQuotaUnit;
  /** Present on quota packs only. */
  quotaAmount?: number;
}

/**
 * Entry of the console product list (management key); not returned by any SDK method. Look products
 * up while building the app and record what you sell in your config.
 */
export interface VibePayProduct {
  outProductId: string;
  productName: string;
  productIconUrl?: string;
  capabilityStatus: VibePayCapabilityStatus;
  statusVersion?: number;
  billingMode?: VibePayBillingMode;
  /** Present on quota packs only. */
  quotaUnit?: VibePayQuotaUnit;
  reasonMessage?: string | null;
  chargingOptions: VibePayChargingOption[];
  /** Console list only: Alipay setup page for products that are not ENABLED yet. */
  configurationUrl?: string;
}

/** buyerId is the app's stable user ID (1-256 chars); the same user must always use the same value. */
export interface VibePayBuyerInput {
  outProductId: string;
  buyerId: string;
}

export interface VibePayCreatePurchaseInput extends VibePayBuyerInput {
  /** Idempotency key (1-128 chars): generate once per new purchase, persist it, reuse it on retries. */
  outRequestNo: string;
  /** Omit for single-option products; the response then carries no `chargingOption`. */
  skuId?: string;
}

export interface VibePayVerifyQuotaInput extends VibePayBuyerInput {
  /** Idempotency key (1-128 chars); reuse it when refreshing or retrying the same consumption. */
  outRequestNo: string;
  /** Amount to deduct, 1-99999999. */
  amount: number;
  consumeReason: string;
}

export interface VibePayRefreshQuotaInput extends VibePayBuyerInput {
  /** The outRequestNo used by the verify call being refreshed. */
  outRequestNo: string;
}

/** Upstream access decision; everything except `decision`, `capabilityStatus` and `chargingOptions` may be absent. */
export interface VibePayConsultResult {
  decision: 'ALLOW' | 'PURCHASE_REQUIRED' | 'DENY';
  reasonCode?: string;
  validFrom?: string | null;
  validUntil?: string | null;
  productName?: string;
  productIconUrl?: string;
  capabilityStatus: VibePayCapabilityStatus;
  chargingOptions: VibePayChargingOption[];
  purchaseUrl?: string;
  purchaseQrCode?: string;
}

export interface VibePayPurchaseCreated {
  orderNo: string;
  /** Echo of the request number. */
  outRequestNo: string;
  purchaseUrl: string | null;
  /** QR image URL; use it directly as <img src>. */
  purchaseQrCode: string | null;
  expireTime: string | null;
  /** UNKNOWN at creation; confirm payment through queryPurchase. */
  paymentStatus: VibePayPaymentStatus;
  /** Null when the order was created without a skuId (single-option products). */
  chargingOption: VibePayChargingOption | null;
}

export interface VibePayOrder {
  id: string;
  orderNo: string;
  /** Internal ID of the project or app the key belongs to. */
  appId: string;
  outRequestNo: string;
  outProductId: string;
  /** Hash of buyerId; the raw value is never returned. */
  buyerKey: string;
  skuId: string | null;
  billingMode: VibePayBillingMode | null;
  quotedAmount: string | null;
  paidAmount: string | null;
  currency: string | null;
  entryStatus: VibePayEntryStatus;
  /** UNKNOWN means not confirmed yet, not unpaid; never tell the user to pay again. */
  paymentStatus: VibePayPaymentStatus;
  paymentCheckedAt: string | null;
  paymentStatusSource: string | null;
  tradeNo: string | null;
  purchaseUrl: string | null;
  purchaseQrCode: string | null;
  chargingOption: VibePayChargingOption | null;
  expireTime: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VibePayQuota {
  quotaUnit: VibePayQuotaUnit;
  total: number;
  used: number;
  remaining: number;
  asOfTime: string;
}

export interface VibePayConsumption {
  action: 'VERIFY' | 'REFRESH';
  /** Only SUCCEEDED means the quota was deducted and the service may be delivered. */
  consumeStatus: VibePayConsumeStatus;
  consumeOrderId: string | null;
  consumed: number;
  remaining: number | null;
  reasonCode: string | null;
  updateTime: string;
}

export interface VibePayCapabilities {
  apiVersion: string;
  providerConfigured: boolean;
  capabilities: {
    purchaseConsult: boolean;
    purchase: boolean;
    purchaseRequestQuery: boolean;
    entitlementQuery: boolean;
    consumption: boolean;
    consumptionQuery: boolean;
  };
  limitations: string[];
}

export interface VibePayWaitOptions {
  intervalMs?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/** Thrown by waitForPayment; branch on reason, not on the message. */
export class VibePayPaymentError extends Error {
  constructor(
    readonly reason: 'EXPIRED' | 'FAILED' | 'REFUNDED' | 'TIMEOUT',
    /** The last order seen when polling stopped. */
    readonly order: VibePayOrder,
  ) {
    super(
      reason === 'TIMEOUT'
        ? `WeaveFox Vibe Pay purchase ${order.outRequestNo} was not confirmed as PAID before the timeout`
        : `WeaveFox Vibe Pay purchase ${order.outRequestNo} is ${reason}`,
    );
    this.name = 'VibePayPaymentError';
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Rate limits, upstream failures and network errors clear on their own; other failures do not. */
function isTransient(error: unknown): boolean {
  if (!(error instanceof CloudError)) return true;
  if (error.status === 429) return error.code === 'rate_limit_error';
  return error.status === 502 || error.status === 503 || error.status === 504;
}

// Platform limits; checking them here turns a guaranteed 400 into a local TypeError.
const PRODUCT_ID_MAX = 128;
const BUYER_ID_MAX = 256;
const REQUEST_NO_MAX = 128;
const REASON_MAX = 256;
const AMOUNT_MAX = 99_999_999;

function assertText(value: unknown, name: string, max: number): void {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) {
    throw new TypeError(`${name} must be a non-empty string of at most ${max} characters`);
  }
}

function assertBuyerInput(input: VibePayBuyerInput): void {
  assertText(input.outProductId, 'outProductId', PRODUCT_ID_MAX);
  assertText(input.buyerId, 'buyerId', BUYER_ID_MAX);
}

function assertRequestNo(value: unknown): void {
  assertText(value, 'outRequestNo', REQUEST_NO_MAX);
}

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createVibePay } from '@weavefox/weaver';
 * const vibePay = createVibePay();
 * const order = await vibePay.createPurchase({ outProductId, buyerId, outRequestNo });
 * const status = await vibePay.queryPurchase(order.outRequestNo); // poll this every 15 s until PAID
 * ```
 */
export function createVibePay() {
  const { get, post } = createCloudClient('vibe-pay');

  return {
    /** Access decision for one-time and duration products. Quota products return 400; use queryQuota instead. */
    async consultPurchase(input: VibePayBuyerInput): Promise<VibePayConsultResult> {
      assertBuyerInput(input);
      return post(CONSULT_PATH, input);
    },

    /** Creates an Alipay purchase. The same outRequestNo returns the original order; changing its parameters returns 409. */
    async createPurchase(input: VibePayCreatePurchaseInput): Promise<VibePayPurchaseCreated> {
      assertBuyerInput(input);
      assertRequestNo(input.outRequestNo);
      if (input.skuId !== undefined) assertText(input.skuId, 'skuId', PRODUCT_ID_MAX);
      return post(CREATE_PATH, input);
    },

    /** Confirms payment status; an unconfirmed order triggers one immediate Alipay query. */
    async queryPurchase(outRequestNo: string): Promise<VibePayOrder> {
      assertRequestNo(outRequestNo);
      return get(QUERY_PATH, { outRequestNo });
    },

    /** Current quota balance of a quota pack for the buyer. */
    async queryQuota(input: VibePayBuyerInput): Promise<VibePayQuota> {
      assertBuyerInput(input);
      return post(QUOTA_QUERY_PATH, input);
    },

    /** Deducts quota atomically. Insufficient balance throws CloudError 429 insufficient_quota. */
    async verifyQuota(input: VibePayVerifyQuotaInput): Promise<VibePayConsumption> {
      assertBuyerInput(input);
      assertRequestNo(input.outRequestNo);
      assertText(input.consumeReason, 'consumeReason', REASON_MAX);
      if (!Number.isInteger(input.amount) || input.amount < 1 || input.amount > AMOUNT_MAX) {
        throw new TypeError(`amount must be an integer between 1 and ${AMOUNT_MAX}`);
      }
      return post(QUOTA_VERIFY_PATH, input);
    },

    /** Looks up the final status of a verify call by its outRequestNo. */
    async refreshQuota(input: VibePayRefreshQuotaInput): Promise<VibePayConsumption> {
      assertBuyerInput(input);
      assertRequestNo(input.outRequestNo);
      return post(QUOTA_REFRESH_PATH, input);
    },

    /** Capability switches and platform limitations. */
    getCapabilities(): Promise<VibePayCapabilities> {
      return get(CAPABILITIES_PATH);
    },

    /**
     * Polls queryPurchase every intervalMs until paymentStatus is PAID.
     * Rate limits (429 rate_limit_error), upstream failures (502/503/504) and network errors are retried
     * until timeoutMs. Stops with VibePayPaymentError when entryStatus is EXPIRED or FAILED, when the
     * order was REFUNDED, or when timeoutMs elapses; any other error (401/403/404, quota exhausted) is
     * thrown immediately.
     *
     * For long-lived servers only: cloud functions time out long before the default 10-minute window,
     * so there the client polls `queryPurchase` itself.
     */
    async waitForPayment(outRequestNo: string, options: VibePayWaitOptions = {}): Promise<VibePayOrder> {
      const { intervalMs = 15000, timeoutMs = 600000, signal } = options;
      const deadline = Date.now() + timeoutMs;
      let lastOrder: VibePayOrder | null = null;
      let lastTransientError: unknown;
      while (true) {
        let order: VibePayOrder | null = null;
        try {
          order = await get<VibePayOrder>(QUERY_PATH, { outRequestNo }, { signal });
        } catch (error) {
          if (signal?.aborted || !isTransient(error)) throw error;
          lastTransientError = error;
        }
        if (order) {
          lastOrder = order;
          if (order.paymentStatus === 'PAID') return order;
          if (order.entryStatus === 'EXPIRED' || order.entryStatus === 'FAILED') {
            throw new VibePayPaymentError(order.entryStatus, order);
          }
          if (order.paymentStatus === 'REFUNDED') {
            throw new VibePayPaymentError('REFUNDED', order);
          }
        }
        if (Date.now() + intervalMs > deadline) {
          if (lastOrder) throw new VibePayPaymentError('TIMEOUT', lastOrder);
          throw lastTransientError;
        }
        await sleep(intervalMs, signal);
      }
    },
  };
}
