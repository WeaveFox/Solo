# amap — 高德地图服务 (AMap)

11 read-only actions over the AMap open API: geocoding, POI search, route planning, districts, weather, input tips. All actions are `GET` under base `/api/v1/cloud/amap`, scope `cloud:amap:<kebab-action>`. The AMap key is held by the platform; callers never handle it.

The response is the **AMMap upstream JSON returned unchanged** — field meanings follow the [AMap Web Service docs](https://lbs.amap.com/api/webservice/summary) for the corresponding action. Upstream business failure (e.g. invalid coordinates) → 400.

## Weaver SDK (Recommended)

Enable AMap for the app, then use `createAmap()` from `@weavefox/weaver` inside an Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call AMap from the browser. The AMap key is held by the platform.

```js
import { createAmap } from '@weavefox/weaver';

const amap = createAmap();
const { geocodes } = await amap.geocode({ address: '浙江省杭州市西湖区', city: '杭州' });
const { tips } = await amap.tips({ keywords: '西湖', city: '杭州' });
const route = await amap.route('transit', { origin: '120.155,30.274', destination: '120.149,30.246', city: '杭州' });
```

Methods: `geocode`, `regeocode`, `searchPoi`, `searchPoiAround`, `route(mode, …)`, `district`, `weather`, `tips`. Each method sends only the parameters you provide; extra AMap parameters are forwarded as-is. `route('transit', …)` requires `city`. HTTP failures throw `CloudError` with `status` and the platform `code` when present. For the full parameter tables use the raw contract below.

## Actions

### Geocoding — `GET /geocode`

Address → coordinates.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `address` | query | string | Yes | Structured or free-form address |
| `city` | query | string | No | City name/citycode/adcode |

### Reverse geocoding — `GET /regeocode`

Coordinates → address.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `location` | query | string | Yes | `lng,lat` |
| `extensions` | query | string | No | `base` \| `all` |
| `radius` / `poitype` / `roadlevel` / `homeorcorp` | query | string | No | See AMap docs |

### POI keyword search — `GET /poi/search`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | Search keywords |
| `city` / `citylimit` / `types` / `location` / `radius` / `pageSize` / `pageNum` / `extensions` | query | string | No | See AMap docs |

### POI around search — `GET /poi/around`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `location` | query | string | Yes | Center `lng,lat` |
| `keywords` / `types` / `radius` / `sortrule` / `pageSize` / `pageNum` / `extensions` | query | string | No | See AMap docs |

### Route planning — `GET /route/{driving|walking|bicycling|transit}`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `origin` | query | string | Yes | Start `lng,lat` |
| `destination` | query | string | Yes | End `lng,lat` |
| `city` | query | string | transit only | City (transit route requires it) |
| others | query | string | No | Per-action options, see AMap docs — driving: `waypoints` / `strategy` / `avoidpolygons` / `avoidroad` / `originid` / …; walking: `origin_id` / `destination_id`; bicycling: none; transit: `strategy` / `nightflag` / `date` / `time` / `cityd` |

### District query — `GET /district`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | District name/adcode |
| `subdistrict` / `extensions` / `filter` / `page` / `offset` | query | string | No | See AMap docs |

### Weather — `GET /weather`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `city` | query | string | Yes | City name/adcode |
| `extensions` | query | string | No | `base` \| `all` |

### Input tips — `GET /tips`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | Input hint keywords |
| `city` / `citylimit` / `datatype` / `type` / `location` | query | string | No | See AMap docs |

## Response example (geocoding)

```json
{ "status": "1", "info": "OK", "infocode": "10000", "count": "1", "geocodes": [ { "formatted_address": "…", "location": "116.397428,39.90923" } ] }
```

## Scenarios

- Address input autocomplete (`tips`) + geocoding for location fields
- Nearby search and route planning for local-life features
- Weather display

## Metering

counter: a successful call charges 1. Monthly: workspace pool 1,000 / app 200; qps 5 / qpm 60 (the per-second limit protects the platform's shared AMap key quota).
