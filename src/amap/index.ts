import { createCloudClient } from '../utils/cloud';

/**
 * The AMap upstream JSON returned unchanged. Field meanings follow the AMap
 * Web Service docs for the corresponding action; only the envelope is typed.
 */
export interface AmapResult {
  status: string;
  info: string;
  infocode: string;
  [key: string]: unknown;
}

/** Extra AMap parameters are forwarded as-is; see the AMap Web Service docs. */
type AmapParams = Record<string, string | undefined>;

export interface AmapGeocodeInput extends AmapParams {
  address: string;
}

export interface AmapRegeocodeInput extends AmapParams {
  location: string;
}

export interface AmapPoiSearchInput extends AmapParams {
  keywords: string;
}

export interface AmapPoiAroundInput extends AmapParams {
  location: string;
}

export interface AmapRouteInput extends AmapParams {
  origin: string;
  destination: string;
}

export interface AmapDistrictInput extends AmapParams {
  keywords: string;
}

export interface AmapWeatherInput extends AmapParams {
  city: string;
}

export interface AmapTipsInput extends AmapParams {
  keywords: string;
}

export type AmapRouteMode = 'driving' | 'walking' | 'bicycling' | 'transit';

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createAmap } from '@weavefox/weaver';
 * const { geocodes } = await createAmap().geocode({ address: '浙江省杭州市' });
 * ```
 */
export function createAmap() {
  const { request } = createCloudClient('AMAP');

  async function get(path: string, params: AmapParams): Promise<AmapResult> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) query.set(key, value);
    }
    const search = query.toString();
    const response = await request(`/amap${path}${search ? `?${search}` : ''}`);
    return response.json();
  }

  return {
    /** Address → coordinates. */
    geocode(input: AmapGeocodeInput): Promise<AmapResult> {
      return get('/geocode', input);
    },

    /** Coordinates → address. */
    regeocode(input: AmapRegeocodeInput): Promise<AmapResult> {
      return get('/regeocode', input);
    },

    /** POI keyword search. */
    searchPoi(input: AmapPoiSearchInput): Promise<AmapResult> {
      return get('/poi/search', input);
    },

    /** POI around search, centered on `location`. */
    searchPoiAround(input: AmapPoiAroundInput): Promise<AmapResult> {
      return get('/poi/around', input);
    },

    /**
     * Route planning. `route('transit', …)` requires `city`.
     *
     * @example
     * ```ts
     * const route = await amap.route('driving', { origin: '120.03,30.28', destination: '120.13,30.27' });
     * ```
     */
    route(mode: AmapRouteMode, input: AmapRouteInput): Promise<AmapResult> {
      if (mode === 'transit' && !input.city) {
        throw new Error('Amap transit routes require a city');
      }
      return get(`/route/${mode}`, input);
    },

    /** Administrative district query. */
    district(input: AmapDistrictInput): Promise<AmapResult> {
      return get('/district', input);
    },

    /** Weather by city name or adcode. */
    weather(input: AmapWeatherInput): Promise<AmapResult> {
      return get('/weather', input);
    },

    /** Input tips for address autocomplete. */
    tips(input: AmapTipsInput): Promise<AmapResult> {
      return get('/tips', input);
    },
  };
}
