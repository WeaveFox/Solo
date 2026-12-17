import { describe, expect, it } from 'vitest';
import { CloudError, createAmap } from '../../src';
import { mockFetch, setupCloudMocks } from '../utils/cloud.mock';

const basePath = '/api/v1/cloud/amap';
const ok: Record<string, unknown> = { status: '1', info: 'OK', infocode: '10000' };

function lastCall(fetch: ReturnType<typeof mockFetch>) {
  const [url, init] = fetch.mock.calls[0];
  return { url: new URL(String(url)), init };
}

type Amap = ReturnType<typeof createAmap>;
type Call = (amap: Amap) => Promise<unknown>;

describe('createAmap', () => {
  setupCloudMocks();

  it('sends the documented query parameters and returns the upstream JSON unchanged', async () => {
    const result = {
      ...ok, count: '1',
      geocodes: [{ formatted_address: '北京市朝阳区', location: '116.397428,39.90923' }],
    };
    const fetch = mockFetch(Response.json(result));
    await expect(createAmap().geocode({ address: '北京市朝阳区', city: '北京' })).resolves.toEqual(result);

    const { url, init } = lastCall(fetch);
    expect(url.pathname).toBe(`${basePath}/geocode`);
    expect(url.searchParams.get('address')).toBe('北京市朝阳区');
    expect(url.searchParams.get('city')).toBe('北京');
    expect(init?.method).toBeUndefined();
    expect(init?.redirect).toBe('error');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer test-key');
  });

  it('omits undefined parameters and forwards extra AMap parameters as-is', async () => {
    const fetch = mockFetch(Response.json(ok));
    await createAmap().regeocode({ location: '116.397428,39.90923', extensions: 'all', radius: undefined });
    const { url } = lastCall(fetch);
    expect(url.pathname).toBe(`${basePath}/regeocode`);
    expect([...url.searchParams.keys()].sort()).toEqual(['extensions', 'location']);
  });

  it.each<[string, Call, string]>([
    ['geocode', (amap) => amap.geocode({ address: '北京市朝阳区' }), '/geocode'],
    ['regeocode', (amap) => amap.regeocode({ location: '116.397428,39.90923' }), '/regeocode'],
    ['searchPoi', (amap) => amap.searchPoi({ keywords: '咖啡馆', city: '北京' }), '/poi/search'],
    ['searchPoiAround', (amap) => amap.searchPoiAround({ location: '116.397428,39.90923', radius: '1000' }), '/poi/around'],
    ['district', (amap) => amap.district({ keywords: '北京' }), '/district'],
    ['weather', (amap) => amap.weather({ city: '110000', extensions: 'all' }), '/weather'],
    ['tips', (amap) => amap.tips({ keywords: '西单', city: '北京' }), '/tips'],
  ])('%s requests its documented path', async (_, call, path) => {
    const fetch = mockFetch(Response.json(ok));
    await call(createAmap());
    expect(new URL(String(fetch.mock.calls[0][0])).pathname).toBe(`${basePath}${path}`);
  });

  it.each(['driving', 'walking', 'bicycling', 'transit'] as const)('plans a %s route', async (mode) => {
    const fetch = mockFetch(Response.json({ ...ok, route: {} }));
    await createAmap().route(mode, { origin: '120.03,30.28', destination: '120.13,30.27', city: '杭州' });
    expect(new URL(String(fetch.mock.calls[0][0])).pathname).toBe(`${basePath}/route/${mode}`);
  });

  it('rejects a transit route without a city before any request', () => {
    const fetch = mockFetch(Response.json(ok));
    expect(() => createAmap().route('transit', { origin: '120.03,30.28', destination: '120.13,30.27' }))
      .toThrow('Amap transit routes require a city');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reports upstream business failures as CloudError', async () => {
    mockFetch(Response.json({ error: { message: 'invalid coordinates', code: 'amap_upstream_error' } }, { status: 400 }));
    const error = await createAmap().weather({ city: '杭州' }).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(CloudError);
    expect(error).toMatchObject({ status: 400, code: 'amap_upstream_error', message: 'invalid coordinates' });
  });
});
