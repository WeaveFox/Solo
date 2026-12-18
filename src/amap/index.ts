import { createCloudClient } from '../utils/cloud';

export interface AmapGeocodeResult {
  formattedAddress: string;
  province: string;
  city: string;
  district: string;
  township: string | Record<string, unknown> | unknown[];
  neighborhood: string | Record<string, unknown> | unknown[];
  building: string | Record<string, unknown> | unknown[];
  longitude: string;
  latitude: string;
  level: string;
}

export interface AmapRegeocodeResult {
  formattedAddress: string;
  addressComponent: {
    province: string;
    city: string;
    citycode: string;
    district: string;
    adcode: string;
    township: string;
    towncode: string;
    neighborhood?: unknown;
    building?: unknown;
    streetNumber?: unknown;
  };
}

export interface AmapPoiItem {
  id: string;
  name: string;
  address: string;
  location: string;
  typecode: string;
  type: string;
  pname: string;
  cityname: string;
  adname: string;
  distance?: string;
  tel?: string;
  postcode?: string;
  adcode?: string;
  photos?: { title: string; url: string }[];
}

export interface AmapPathStep {
  instruction: string;
  road: string;
  distance: string;
  duration: string;
  polyline: string;
  action: string;
  assistantAction: string;
  orientation: string;
}

export interface AmapPath {
  pathId: string;
  distance: number;
  duration: number;
  strategy: string;
  steps: AmapPathStep[];
}

export interface AmapTransitSegment {
  distance: number;
  duration: number;
  walkingDistance: number;
  transitDistance: number;
  cost: number;
  segments: unknown[];
  steps: unknown[];
}

export interface AmapTransitResult {
  distance: number;
  duration: number;
  walkingDistance: number;
  busDistance: number;
  transits: AmapTransitSegment[];
}

export interface AmapDistrict {
  adcode: string;
  name: string;
  center: string;
  level: string;
  citycode: string;
  polyline?: string;
  districts: AmapDistrict[];
}

export interface AmapWeatherResult {
  city: string;
  adcode: string;
  province: string;
  weather: string;
  temperature: string;
  windDirection: string;
  windPower: string;
  humidity: string;
  reportTime: string;
  forecasts?: unknown[];
}

export interface AmapTip {
  keywords: string;
  address: string;
  location: string;
  adcode: string;
  city: string;
  district: string;
  typecode: string;
}

/** Only documented parameters are accepted; unknown query parameters are ignored by the platform. */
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

export type AmapRouteResult = AmapPath[] | AmapTransitResult;

/**
 * Server only. Reads the WEAVEFOX_API_KEY injected by Agentbase cloud functions.
 *
 * @example
 * ```ts
 * import { createAmap } from '@weavefox/weaver';
 * const geocodes = await createAmap().geocode({ address: '浙江省杭州市' });
 * ```
 */
export function createAmap() {
  const { get } = createCloudClient('AMAP');

  function route(mode: 'transit', input: AmapRouteInput): Promise<AmapTransitResult>;
  function route(mode: Exclude<AmapRouteMode, 'transit'>, input: AmapRouteInput): Promise<AmapPath[]>;
  function route(mode: AmapRouteMode, input: AmapRouteInput): Promise<AmapRouteResult>;
  function route(mode: AmapRouteMode, input: AmapRouteInput): Promise<AmapRouteResult> {
    if (mode === 'transit' && !input.city) {
      throw new Error('Amap transit routes require a city');
    }
    return get<AmapRouteResult>(`/amap/route/${mode}`, input);
  }

  return {
    /** Address → coordinates. */
    geocode(input: AmapGeocodeInput): Promise<AmapGeocodeResult[]> {
      return get<AmapGeocodeResult[]>('/amap/geocode', input);
    },

    /** Coordinates → address. */
    regeocode(input: AmapRegeocodeInput): Promise<AmapRegeocodeResult> {
      return get<AmapRegeocodeResult>('/amap/regeocode', input);
    },

    /** POI keyword search. */
    searchPoi(input: AmapPoiSearchInput): Promise<AmapPoiItem[]> {
      return get<AmapPoiItem[]>('/amap/poi/search', input);
    },

    /** POI around search, centered on `location`. */
    searchPoiAround(input: AmapPoiAroundInput): Promise<AmapPoiItem[]> {
      return get<AmapPoiItem[]>('/amap/poi/around', input);
    },

    /**
     * Route planning. `route('transit', …)` requires `city`.
     *
     * @example
     * ```ts
     * const routes = await amap.route('driving', { origin: '120.03,30.28', destination: '120.13,30.27' });
     * ```
     */
    route,

    /** Administrative district query. */
    district(input: AmapDistrictInput): Promise<AmapDistrict[]> {
      return get<AmapDistrict[]>('/amap/district', input);
    },

    /** Weather by city name or adcode. */
    weather(input: AmapWeatherInput): Promise<AmapWeatherResult> {
      return get<AmapWeatherResult>('/amap/weather', input);
    },

    /** Input tips for address autocomplete. */
    tips(input: AmapTipsInput): Promise<AmapTip[]> {
      return get<AmapTip[]>('/amap/tips', input);
    },
  };
}
