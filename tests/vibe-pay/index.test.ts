import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudError, createVibePay, VibePayPaymentError } from '../../src';
import type {
  VibePayCapabilities,
  VibePayChargingOption,
  VibePayConsultResult,
  VibePayConsumption,
  VibePayOrder,
  VibePayPurchaseCreated,
} from '../../src';
import { expectPost, mockFetch, setupCloudMocks } from '../utils/cloud.mock';

const baseUrl = 'https://www.weavefox.cn/api/v1/cloud';
const buyer = { outProductId: '55cc3f91-3b2e-4a9b-9d8f-2c1e5f7a4b6d', buyerId: 'user-1' };

const chargingOption: VibePayChargingOption = {
  skuId: 'S0806000220889805',
  planId: 'PLAN_EBOOK_QUOTA_10',
  displayName: '体验',
  billingMode: 'QUANTITY',
  price: '0.10',
  currency: 'CNY',
  priceVersion: 1,
  entitlementRule: 'QUOTA',
  quotaUnit: 'COUNT',
  quotaAmount: 10,
};

const product = {
  outProductId: buyer.outProductId,
  productName: '云谌的电子书',
  productIconUrl: 'https://example.test/ebook.png',
  capabilityStatus: 'ENABLED',
  statusVersion: 3,
  billingMode: 'QUANTITY',
  quotaUnit: 'COUNT',
  reasonMessage: null,
  chargingOptions: [chargingOption],
};

const created: VibePayPurchaseCreated = {
  orderNo: 'vp_2bf8a5205ce63c585415102439ac8610',
  outRequestNo: 'order-20261217-0001',
  purchaseUrl: 'alipays://platformapi/startapp',
  purchaseQrCode: 'https://mobilecodec.alipay.com/show.htm?code=28166295arf5xnbpcnxec15',
  expireTime: '2026-12-17T07:18:27.000Z',
  paymentStatus: 'UNKNOWN',
  chargingOption,
};

function order(overrides: Partial<VibePayOrder> = {}): VibePayOrder {
  return {
    id: '1024',
    orderNo: 'vp_2bf8a5205ce63c585415102439ac8610',
    appId: '2001',
    outRequestNo: 'order-20261217-0001',
    outProductId: buyer.outProductId,
    buyerKey: '9f86d***',
    skuId: chargingOption.skuId,
    billingMode: 'QUANTITY',
    quotedAmount: '0.10',
    paidAmount: null,
    currency: 'CNY',
    entryStatus: 'READY',
    paymentStatus: 'UNKNOWN',
    paymentCheckedAt: null,
    paymentStatusSource: null,
    tradeNo: null,
    purchaseUrl: 'alipays://platformapi/startapp',
    purchaseQrCode: 'https://mobilecodec.alipay.com/show.htm?code=28166295arf5xnbpcnxec15',
    chargingOption,
    expireTime: '2026-12-17T07:18:27.000Z',
    paidAt: null,
    createdAt: '2026-12-17T07:17:27.000Z',
    updatedAt: '2026-12-17T07:17:27.000Z',
    ...overrides,
  };
}

function mockResponses(...responses: Response[]) {
  const queue = [...responses];
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () => {
    const value = queue.length > 1 ? queue.shift()! : queue[0];
    return value.clone();
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function mockOrders(first: VibePayOrder, ...rest: VibePayOrder[]) {
  return mockResponses(...[first, ...rest].map((value) => Response.json(value)));
}

function errorResponse(status: number, type: string, code?: string) {
  return Response.json({ error: { type, code, message: type } }, { status });
}

const CAPABILITIES: VibePayCapabilities = {
  apiVersion: '1.0',
  providerConfigured: true,
  capabilities: {
    purchaseConsult: true,
    purchase: true,
    purchaseRequestQuery: true,
    entitlementQuery: true,
    consumption: true,
    consumptionQuery: true,
  },
  limitations: ['UNKNOWN 不代表未支付'],
};

describe('createVibePay', () => {
  setupCloudMocks();

  it('reads capabilities', async () => {
    const capabilities = CAPABILITIES;
    const fetch = mockFetch(Response.json(capabilities));
    await expect(createVibePay().getCapabilities()).resolves.toEqual(capabilities);
    expect(fetch.mock.calls[0][0]).toBe(`${baseUrl}/vibe-pay/capabilities`);
  });

  it('queries an order by outRequestNo, encoding the value', async () => {
    const fetch = mockFetch(Response.json(order()));
    await expect(createVibePay().queryPurchase('order 1/2')).resolves.toEqual(order());
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe(`${baseUrl}/vibe-pay/purchase/query?outRequestNo=order+1%2F2`);
    expect(init).toMatchObject({ redirect: 'error' });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('consults a purchase for one-time and duration products', async () => {
    const consult: VibePayConsultResult = {
      decision: 'PURCHASE_REQUIRED',
      reasonCode: 'NO_ENTITLEMENT',
      validFrom: null,
      validUntil: null,
      productName: product.productName,
      productIconUrl: product.productIconUrl,
      capabilityStatus: 'ENABLED',
      chargingOptions: [chargingOption],
      purchaseUrl: 'alipays://platformapi/startapp',
      purchaseQrCode: 'https://mobilecodec.alipay.com/show.htm?code=28166295arf5xnbpcnxec15',
    };
    await expectPost('/vibe-pay/purchase/consult', createVibePay().consultPurchase, buyer, consult);
  });

  it('creates a purchase and omits skuId when it is not given; the platform then echoes no tier', async () => {
    const createdWithoutTier: VibePayPurchaseCreated = { ...created, chargingOption: null };
    const fetch = mockFetch(Response.json(createdWithoutTier));
    const input = { ...buyer, outRequestNo: 'order-20261217-0001' };
    await expect(createVibePay().createPurchase({ ...input, skuId: undefined })).resolves.toEqual(createdWithoutTier);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `${baseUrl}/vibe-pay/purchase/create`,
      expect.objectContaining({ method: 'POST' }),
    );
    expect(JSON.parse(fetch.mock.calls[0][1]?.body as string)).toEqual(input);
  });

  it('creates a purchase with an explicit skuId', async () => {
    await expectPost(
      '/vibe-pay/purchase/create',
      createVibePay().createPurchase,
      { ...buyer, outRequestNo: 'order-20261217-0001', skuId: chargingOption.skuId },
      created,
    );
  });

  it('queries the quota balance', async () => {
    const quota = { quotaUnit: 'COUNT', total: 10, used: 2, remaining: 8, asOfTime: '2026-12-17 14:41:57' };
    await expectPost('/vibe-pay/quota/query', createVibePay().queryQuota, buyer, quota);
  });

  it('verifies quota with the amount and reason', async () => {
    const consumption: VibePayConsumption = {
      action: 'VERIFY',
      consumeStatus: 'SUCCEEDED',
      consumeOrderId: 'VPQ20261217144055981',
      consumed: 1,
      remaining: 8,
      reasonCode: null,
      updateTime: '2026-12-17T14:40:56.000Z',
    };
    await expectPost(
      '/vibe-pay/quota/verify',
      createVibePay().verifyQuota,
      { ...buyer, outRequestNo: 'consume-20261217-0001', amount: 1, consumeReason: '下载《电子书》' },
      consumption,
    );
  });

  it('refreshes a consumption by its original outRequestNo', async () => {
    const consumption: VibePayConsumption = {
      action: 'REFRESH',
      consumeStatus: 'SUCCEEDED',
      consumeOrderId: 'VPQ20261217144055981',
      consumed: 1,
      remaining: 8,
      reasonCode: null,
      updateTime: '2026-12-17T14:40:56.000Z',
    };
    await expectPost(
      '/vibe-pay/quota/refresh',
      createVibePay().refreshQuota,
      { ...buyer, outRequestNo: 'consume-20261217-0001' },
      consumption,
    );
  });

  it.each([
    [409, 'invalid_request_error', { type: 'invalid_request_error', message: 'Out request no already used with different params' }],
    [429, 'insufficient_quota', { type: 'insufficient_quota', message: 'Quota insufficient' }],
    [429, 'rate_limit_error', { type: 'rate_limit_error', message: 'Too many requests' }],
    [502, 'upstream_error', { type: 'cloud_service_error', code: 'upstream_error', message: 'Alipay error' }],
    [504, 'upstream_timeout', { type: 'cloud_service_error', code: 'upstream_timeout', message: 'Alipay timeout' }],
  ])('maps HTTP %i to CloudError with code %s', async (status, code, error) => {
    mockFetch(Response.json({ error }, { status }));
    const failure = await createVibePay().queryQuota(buyer).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(CloudError);
    expect(failure).toMatchObject({ status, code });
  });

  it.each([undefined, ' '])('rejects a missing or blank service key (%s)', (key) => {
    vi.stubEnv('WEAVEFOX_API_KEY', key);
    expect(() => createVibePay()).toThrow('WEAVEFOX_API_KEY');
  });

  it('rejects browser use even with a service key', () => {
    vi.stubGlobal('window', {});
    expect(() => createVibePay()).toThrow('must be called from the server');
  });

  it('always calls the online cloud base URL', async () => {
    const fetch = mockFetch(Response.json(CAPABILITIES));
    await createVibePay().getCapabilities();
    expect(fetch.mock.calls[0][0]).toBe(`${baseUrl}/vibe-pay/capabilities`);
  });

  describe('input guards', () => {
    it('rejects an empty or over-long buyerId before calling the platform', async () => {
      const fetch = mockFetch(Response.json({}));
      await expect(createVibePay().consultPurchase({ ...buyer, buyerId: '' })).rejects.toThrow(TypeError);
      await expect(createVibePay().consultPurchase({ ...buyer, buyerId: 'u'.repeat(257) })).rejects.toThrow('buyerId');
      expect(fetch).not.toHaveBeenCalled();
    });

    it('rejects an empty or over-long outRequestNo', async () => {
      const fetch = mockFetch(Response.json(order()));
      await expect(createVibePay().queryPurchase('   ')).rejects.toThrow('outRequestNo');
      await expect(createVibePay().queryPurchase('r'.repeat(129))).rejects.toThrow('outRequestNo');
      expect(fetch).not.toHaveBeenCalled();
    });

    it('rejects an empty skuId but forwards a valid one', async () => {
      const fetch = mockFetch(Response.json(created));
      await expect(
        createVibePay().createPurchase({ ...buyer, outRequestNo: 'order-20261217-0001', skuId: '' }),
      ).rejects.toThrow('skuId');
      expect(fetch).not.toHaveBeenCalled();
    });

    it('rejects an amount outside 1-99999999 or a non-integer amount', async () => {
      const fetch = mockFetch(Response.json({}));
      const base = { ...buyer, outRequestNo: 'consume-1', consumeReason: '解锁章节' };
      for (const amount of [0, 1.5, 100_000_000]) {
        await expect(createVibePay().verifyQuota({ ...base, amount })).rejects.toThrow('amount');
      }
      expect(fetch).not.toHaveBeenCalled();
    });

    it('rejects an empty or over-long consumeReason', async () => {
      const fetch = mockFetch(Response.json({}));
      const base = { ...buyer, outRequestNo: 'consume-1', amount: 1 };
      await expect(createVibePay().verifyQuota({ ...base, consumeReason: '' })).rejects.toThrow('consumeReason');
      await expect(createVibePay().verifyQuota({ ...base, consumeReason: 'r'.repeat(257) })).rejects.toThrow('consumeReason');
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('waitForPayment', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('returns without waiting when the first query is already PAID', async () => {
      const fetch = mockOrders(order({ paymentStatus: 'PAID', paidAmount: '0.10' }));
      await expect(createVibePay().waitForPayment('order-20261217-0001')).resolves.toMatchObject({ paymentStatus: 'PAID' });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('polls every 15 seconds by default until paymentStatus is PAID', async () => {
      const fetch = mockOrders(order(), order({ paymentStatus: 'PAID', paidAmount: '0.10' }));
      const pending = createVibePay().waitForPayment('order-20261217-0001');

      await vi.advanceTimersByTimeAsync(14999);
      expect(fetch).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1);
      await expect(pending).resolves.toMatchObject({ paymentStatus: 'PAID', paidAmount: '0.10' });
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(vi.getTimerCount()).toBe(0);
    });

    it.each(['EXPIRED', 'FAILED'] as const)('stops with VibePayPaymentError when entryStatus is %s', async (entryStatus) => {
      const fetch = mockOrders(order({ entryStatus }));
      const failure = await createVibePay().waitForPayment('order-20261217-0001').catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(VibePayPaymentError);
      expect(failure).toMatchObject({ name: 'VibePayPaymentError', reason: entryStatus, order: { entryStatus } });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('throws TIMEOUT once timeoutMs elapses without starting another interval', async () => {
      const fetch = mockOrders(order());
      const failure = createVibePay()
        .waitForPayment('order-20261217-0001', { intervalMs: 1000, timeoutMs: 2500 })
        .catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(2500);
      expect(await failure).toMatchObject({
        name: 'VibePayPaymentError', reason: 'TIMEOUT', order: { paymentStatus: 'UNKNOWN', entryStatus: 'READY' },
      });
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('waits up to 10 minutes by default', async () => {
      mockOrders(order());
      const pending = createVibePay().waitForPayment('order-20261217-0001');
      const failure = pending.catch((error: unknown) => error);
      let settled = false;
      pending.then(() => { settled = true; }, () => { settled = true; });

      await vi.advanceTimersByTimeAsync(599999);
      expect(settled).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      expect(settled).toBe(true);
      expect(await failure).toMatchObject({ reason: 'TIMEOUT' });
    });

    it('stops polling when the signal is aborted and forwards it to fetch', async () => {
      const fetch = mockOrders(order());
      const controller = new AbortController();
      const pending = createVibePay().waitForPayment('order-20261217-0001', { intervalMs: 1000, signal: controller.signal });
      expect(fetch.mock.calls[0][1]?.signal).toBe(controller.signal);

      await vi.advanceTimersByTimeAsync(500);
      controller.abort();
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps polling through transient failures (429 rate limit, 504) until the order is PAID', async () => {
      const fetch = mockResponses(
        errorResponse(429, 'rate_limit_error'),
        errorResponse(504, 'cloud_service_error', 'upstream_timeout'),
        Response.json(order({ paymentStatus: 'PAID' })),
      );
      const pending = createVibePay().waitForPayment('order-20261217-0001', { intervalMs: 1000 });

      await vi.advanceTimersByTimeAsync(2000);
      await expect(pending).resolves.toMatchObject({ paymentStatus: 'PAID' });
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps polling through network errors', async () => {
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockRejectedValueOnce(new TypeError('fetch failed'))
        .mockResolvedValueOnce(Response.json(order({ paymentStatus: 'PAID' })));
      vi.stubGlobal('fetch', fetch);
      const pending = createVibePay().waitForPayment('order-20261217-0001', { intervalMs: 1000 });

      await vi.advanceTimersByTimeAsync(1000);
      await expect(pending).resolves.toMatchObject({ paymentStatus: 'PAID' });
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(vi.getTimerCount()).toBe(0);
    });

    it.each([
      [404, 'not_found_error'],
      [401, 'authentication_error'],
      [429, 'insufficient_quota'],
    ])('throws immediately on a non-transient %i (%s)', async (status, type) => {
      const fetch = mockResponses(errorResponse(status, type));
      const error = await createVibePay().waitForPayment('order-20261217-0001').catch((error: unknown) => error);
      expect(error).toMatchObject({ name: 'CloudError', status });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('throws the last transient error at the deadline when no order was ever seen', async () => {
      const fetch = mockResponses(errorResponse(502, 'cloud_service_error', 'upstream_error'));
      const pending = createVibePay()
        .waitForPayment('order-20261217-0001', { intervalMs: 1000, timeoutMs: 2500 })
        .catch((error: unknown) => error);

      await vi.advanceTimersByTimeAsync(2500);
      await expect(pending).resolves.toMatchObject({ name: 'CloudError', status: 502, code: 'upstream_error' });
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('stops with VibePayPaymentError REFUNDED instead of polling to the timeout', async () => {
      const fetch = mockOrders(order({ paymentStatus: 'REFUNDED' }));
      const error = await createVibePay().waitForPayment('order-20261217-0001').catch((error: unknown) => error);
      expect(error).toMatchObject({ name: 'VibePayPaymentError', reason: 'REFUNDED' });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
