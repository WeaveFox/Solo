# amap — 高德地图服务 (AMap)

11 read-only actions over the AMap open API: geocoding, POI search, route planning, districts, weather, input tips. All actions are `GET` on `/api/v1/cloud/amap/<action>`, scope `cloud:amap:<kebab-action>`. The AMap key is held by the platform; callers never handle it.

Responses are **normalized by the platform** into structured camelCase objects (they are not the raw AMap envelope); field meanings follow the [AMap Web Service docs](https://lbs.amap.com/api/webservice/summary) for the corresponding action. Only documented parameters are accepted — unknown query parameters are ignored. Upstream business failure (e.g. invalid coordinates) → 400; upstream request failure → 502, timeout → 504.

## Weaver SDK (Recommended)

Enable AMap for the app, then use `createAmap()` from `@weavefox/weaver` inside an Agentbase cloud function. It reads the platform-injected `WEAVEFOX_API_KEY`; do not configure it in `envVars` or `secretVarNames`, and do not call AMap from the browser. The AMap key is held by the platform.

```js
import { createAmap } from '@weavefox/weaver';

const amap = createAmap();
const geocodes = await amap.geocode({ address: '浙江省杭州市西湖区', city: '杭州' });
const tips = await amap.tips({ keywords: '西湖', city: '杭州' });
const routes = await amap.route('transit', { origin: '120.155,30.274', destination: '120.149,30.246', city: '杭州' });
```

Methods: `geocode`, `regeocode`, `searchPoi`, `searchPoiAround`, `route(mode, …)`, `district`, `weather`, `tips`. Each method returns the normalized payload directly (arrays for list-like actions, objects for single-result actions). `route('transit', …)` requires `city`. HTTP failures throw `CloudError` with `status` and the platform `code` when present. For the full parameter tables use the raw HTTP contract.

## Actions

### Geocoding — `GET /api/v1/cloud/amap/geocode`

Address → coordinates.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `address` | query | string | Yes | Structured or free-form address |
| `city` | query | string | No | City name/citycode/adcode |

Response: array of matches:

| Field | Type | Description |
|---|---|---|
| `formattedAddress` | string | Formatted address |
| `province` / `city` / `district` | string | Administrative region |
| `township` / `neighborhood` / `building` | string \| object \| array | Street-level details (shape depends on AMap data; may be empty) |
| `longitude` / `latitude` | string | Coordinates |
| `level` | string | Match level (e.g. `门址`) |

### Reverse geocoding — `GET /api/v1/cloud/amap/regeocode`

Coordinates → address.

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `location` | query | string | Yes | `lng,lat` |
| `extensions` | query | string | No | `base` \| `all` |
| `radius` / `poitype` / `roadlevel` / `homeorcorp` | query | string | No | Per AMap docs |

Response: `{ formattedAddress, addressComponent: { province, city, citycode, district, adcode, township, towncode, neighborhood?, building?, streetNumber? } }`.

### POI keyword search — `GET /api/v1/cloud/amap/poi/search`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | Search keywords |
| `city` / `citylimit` / `types` / `location` / `radius` / `pageSize` / `pageNum` / `extensions` | query | string | No | Per AMap docs |

Response: array of POI items:

| Field | Type | Description |
|---|---|---|
| `id` / `name` / `address` / `location` | string | Identity, name, address, `lng,lat` |
| `typecode` / `type` | string | Category code and name |
| `pname` / `cityname` / `adname` | string | Province / city / district |
| `distance` / `tel` / `postcode` / `adcode` | string? | Optional details |
| `photos` | `{ title, url }[]?` | Available when `extensions=all` |

### POI around search — `GET /api/v1/cloud/amap/poi/around`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `location` | query | string | Yes | Center `lng,lat` |
| `keywords` / `types` / `radius` / `sortrule` / `pageSize` / `pageNum` / `extensions` | query | string | No | Per AMap docs |

Response: same POI item array as keyword search.

### Route planning — `GET /api/v1/cloud/amap/route/{driving|walking|bicycling|transit}`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `origin` | query | string | Yes | Start `lng,lat` |
| `destination` | query | string | Yes | End `lng,lat` |
| `city` | query | string | transit only | City (transit route requires it) |
| others | query | string | No | Per-action options (AMap docs) — driving: `waypoints` / `strategy` / `avoidpolygons` / `avoidroad` / `originid` / `destinationid` / `destinationtype` / `province` / `number` / `cartype` / `ferry` / `roadaggregation` / `nosteps` / `extensions`; walking: `origin_id` / `destination_id`; bicycling: none; transit: `strategy` / `nightflag` / `date` / `time` / `cityd` / `extensions` |

Response:

- `driving` / `walking` / `bicycling`: array of paths `{ pathId, distance, duration, strategy, steps: [{ instruction, road, distance, duration, polyline, action, assistantAction, orientation }] }` (`distance` / `duration` are numbers)
- `transit`: `{ distance, duration, walkingDistance, busDistance, transits: [{ distance, duration, walkingDistance, transitDistance, cost, segments, steps }] }` (`segments` and `steps` carry the same transfer segments)

### District query — `GET /api/v1/cloud/amap/district`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | District name/adcode |
| `subdistrict` / `extensions` / `filter` / `page` / `offset` | query | string | No | Per AMap docs |

Response: array of districts `{ adcode, name, center, level, citycode, polyline?, districts }` (nested `districts` when `subdistrict > 0`).

### Weather — `GET /api/v1/cloud/amap/weather`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `city` | query | string | Yes | City name/adcode |
| `extensions` | query | string | No | `base` (current weather, default) \| `all` (forecast) |

Response: `{ city, adcode, province, weather, temperature, windDirection, windPower, humidity, reportTime, forecasts? }`. With `extensions=base` the current-weather fields are filled; with `extensions=all` `forecasts` is filled and the current-weather fields are empty.

### Input tips — `GET /api/v1/cloud/amap/tips`

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `keywords` | query | string | Yes | Input hint keywords |
| `city` / `citylimit` / `datatype` / `type` / `location` | query | string | No | Per AMap docs |

Response: array of tips `{ keywords, address, location, adcode, city, district, typecode }`.

## Response example (geocoding)

```json
[
  {
    "formattedAddress": "北京市朝阳区阜通东大街6号",
    "province": "北京市",
    "city": "北京市",
    "district": "朝阳区",
    "longitude": "116.482086",
    "latitude": "39.990496",
    "level": "门址"
  }
]
```

## Errors

- Missing/invalid required query parameter → 400 `invalid_request_error`
- Upstream business failure (e.g. invalid coordinates) → 400 `invalid_request_error`
- Platform/upstream request failure → 502; upstream timeout → 504

## Scenarios

- Address input autocomplete (`tips`) + geocoding for location fields
- Nearby search and route planning for local-life features
- Weather display
