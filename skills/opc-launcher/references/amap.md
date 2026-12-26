# amap — 高德地图服务 (AMap)

11 个只读 action，基于 AMap 开放 API：地理编码、POI 搜索、路线规划、行政区划、天气、输入提示。所有 action 均为 `GET` 请求 `/api/v1/cloud/amap/<action>`，scope 为 `cloud:amap:<kebab-action>`。AMap key 由平台持有；调用方永不接触它。

响应由**平台归一化**为结构化 camelCase 对象（并非 AMap 原始报文）；字段含义参考对应 action 的 [AMap Web Service 文档](https://lbs.amap.com/api/webservice/summary)。只接受文档中列出的参数——未知 query 参数被忽略。上游业务失败（如坐标无效）→ 400；上游请求失败 → 502，超时 → 504。

## Solo SDK（推荐）

为应用启用 AMap，然后在 Agentbase 云函数中使用 `@weavefox/solo` 的 `createAmap()`。它读取平台注入的 `WEAVEFOX_API_KEY`；不要在 `envVars` 或 `secretVarNames` 中配置它，也不要从浏览器调用 AMap。AMap key 由平台持有。

```js
import { createAmap } from '@weavefox/solo';

const amap = createAmap();
const geocodes = await amap.geocode({ address: '浙江省杭州市西湖区', city: '杭州' });
const tips = await amap.tips({ keywords: '西湖', city: '杭州' });
const routes = await amap.route('transit', { origin: '120.155,30.274', destination: '120.149,30.246', city: '杭州' });
```

方法：`geocode`、`regeocode`、`searchPoi`、`searchPoiAround`、`route(mode, …)`、`district`、`weather`、`tips`。每个方法直接返回归一化后的负载（列表型 action 返回数组，单结果 action 返回对象）。`route('transit', …)` 必须传 `city`。HTTP 失败抛出 `CloudError`，含 `status`，平台 `code` 存在时一并携带。完整参数表请使用原始 HTTP 契约。

## Actions

### 地理编码 — `GET /api/v1/cloud/amap/geocode`

地址 → 坐标。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `address` | query | string | Yes | 结构化或自由格式地址 |
| `city` | query | string | No | 城市名/citycode/adcode |

响应：匹配结果数组：

| 字段 | 类型 | 说明 |
|---|---|---|
| `formattedAddress` | string | 格式化地址 |
| `province` / `city` / `district` | string | 行政区 |
| `township` / `neighborhood` / `building` | string \| object \| array | 街道级详情（形态取决于 AMap 数据；可能为空） |
| `longitude` / `latitude` | string | 坐标 |
| `level` | string | 匹配级别（如 `门址`） |

### 逆地理编码 — `GET /api/v1/cloud/amap/regeocode`

坐标 → 地址。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `location` | query | string | Yes | `lng,lat` |
| `extensions` | query | string | No | `base` \| `all` |
| `radius` / `poitype` / `roadlevel` / `homeorcorp` | query | string | No | 按 AMap 文档 |

响应：`{ formattedAddress, addressComponent: { province, city, citycode, district, adcode, township, towncode, neighborhood?, building?, streetNumber? } }`。

### POI 关键字搜索 — `GET /api/v1/cloud/amap/poi/search`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `keywords` | query | string | Yes | 搜索关键字 |
| `city` / `citylimit` / `types` / `location` / `radius` / `pageSize` / `pageNum` / `extensions` | query | string | No | 按 AMap 文档 |

响应：POI 条目数组：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` / `name` / `address` / `location` | string | 标识、名称、地址、`lng,lat` |
| `typecode` / `type` | string | 类别编码与名称 |
| `pname` / `cityname` / `adname` | string | 省 / 市 / 区 |
| `distance` / `tel` / `postcode` / `adcode` | string? | 可选详情 |
| `photos` | `{ title, url }[]?` | `extensions=all` 时返回 |

### POI 周边搜索 — `GET /api/v1/cloud/amap/poi/around`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `location` | query | string | Yes | 中心点 `lng,lat` |
| `keywords` / `types` / `radius` / `sortrule` / `pageSize` / `pageNum` / `extensions` | query | string | No | 按 AMap 文档 |

响应：与关键字搜索相同的 POI 条目数组。

### 路线规划 — `GET /api/v1/cloud/amap/route/{driving|walking|bicycling|transit}`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `origin` | query | string | Yes | 起点 `lng,lat` |
| `destination` | query | string | Yes | 终点 `lng,lat` |
| `city` | query | string | transit only | 城市（transit 路线必填） |
| others | query | string | No | 各 action 的选项（AMap 文档）— driving: `waypoints` / `strategy` / `avoidpolygons` / `avoidroad` / `originid` / `destinationid` / `destinationtype` / `province` / `number` / `cartype` / `ferry` / `roadaggregation` / `nosteps` / `extensions`；walking: `origin_id` / `destination_id`；bicycling: 无；transit: `strategy` / `nightflag` / `date` / `time` / `cityd` / `extensions` |

响应：

- `driving` / `walking` / `bicycling`：路径数组 `{ pathId, distance, duration, strategy, steps: [{ instruction, road, distance, duration, polyline, action, assistantAction, orientation }] }`（`distance` / `duration` 为数字）
- `transit`：`{ distance, duration, walkingDistance, busDistance, transits: [{ distance, duration, walkingDistance, transitDistance, cost, segments, steps }] }`（`segments` 与 `steps` 携带相同的换乘分段）

### 行政区划查询 — `GET /api/v1/cloud/amap/district`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `keywords` | query | string | Yes | 行政区名称/adcode |
| `subdistrict` / `extensions` / `filter` / `page` / `offset` | query | string | No | 按 AMap 文档 |

响应：行政区数组 `{ adcode, name, center, level, citycode, polyline?, districts }`（`subdistrict > 0` 时嵌套 `districts`）。

### 天气 — `GET /api/v1/cloud/amap/weather`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `city` | query | string | Yes | 城市名/adcode |
| `extensions` | query | string | No | `base`（实时天气，默认）\| `all`（预报） |

响应：`{ city, adcode, province, weather, temperature, windDirection, windPower, humidity, reportTime, forecasts? }`。`extensions=base` 时填充实时天气字段；`extensions=all` 时填充 `forecasts`，实时天气字段为空。

### 输入提示 — `GET /api/v1/cloud/amap/tips`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `keywords` | query | string | Yes | 输入提示关键字 |
| `city` / `citylimit` / `datatype` / `type` / `location` | query | string | No | 按 AMap 文档 |

响应：提示条目数组 `{ keywords, address, location, adcode, city, district, typecode }`。

## 响应示例（geocoding）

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

## 错误

- 必填 query 参数缺失或无效 → 400 `invalid_request_error`
- 上游业务失败（如坐标无效）→ 400 `invalid_request_error`
- 平台/上游请求失败 → 502；上游超时 → 504

## 场景

- 地址输入自动补全（`tips`）+ geocoding 用于位置字段
- 本地生活类功能中的周边搜索与路线规划
- 天气展示
