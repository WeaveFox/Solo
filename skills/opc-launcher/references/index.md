# WeaveFox Cloud — 默认技术栈概览

WeaveFox Cloud 是本 skill 的默认后端：统一密钥签发、配额/速率限制、计量、BaaS（agentbase）和一键 Pages 托管。与 [deploy.md](deploy.md) 组合构成默认的全栈闭环。

- API 基址：`https://www.weavefox.cn`
- 管理接口认证：`Authorization: Bearer <management key>`（每密钥速率限制默认 10/min + 每用户 20/min）
- 默认组合：前端托管在 WeaveFox Pages（[deploy.md](deploy.md)）+ 后端使用 WeaveFox Cloud 服务
- 每个服务的端点详情在同级的 `<slug>.md` 文件中

## 默认技术栈组成

1. **WeaveFox Pages 应用托管与发布**：创建一个 Pages 应用（`POST /api/open/v1/apps`），通过 `PATCH /api/open/v1/apps/{publicId}`（应用管理）设置名称、描述和 SEO 友好的子域名（`newPublicId`），然后上传并部署前端构建产物 — [deploy.md](deploy.md)
2. **按需启用 WeaveFox Cloud 服务**：通过启用/停用端点，仅启用产品需要的服务（`agentbase` 提供数据库/认证/云函数，另有 `llm`、`oss`、`moderation`、`ocr`、`audio`、`images`、`amap`、`mail`、`dingtalk-notify`、`vibe-pay`）
3. **调用已启用的服务**：从 agentbase 云函数中调用已启用的服务 — 平台会把应用的服务密钥注入为 `WEAVEFOX_API_KEY`（SDK 自动读取；裸 HTTP 调用时作为 Bearer token 使用）；静态 Pages 产物中不保存任何密钥。`tracker` 是例外：它在浏览器中运行，使用注入的 `window.WFTK`。启用 `agentbase` 后，阅读 [agentbase/overview.md](agentbase/overview.md) 了解数据与认证配置
4. **管理接口**：管理密钥仅在开发期间使用 — 创建/配置应用、启用服务、初始化结构、读取配额/日志；绝不能随前端代码发布

## 应用管理

所有应用端点位于 `https://www.weavefox.cn/api/open/v1` 下，需要管理密钥（Bearer）。它们使用 apps 平面的 `{ code, data }` 信封。

### 创建应用

`POST /apps`（scope `mcp:apps:write`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `name` | body | string | Yes | 应用名称，1–100 字符 |
| `description` | body | string | No | 应用描述，最长 500 字符 |
| `agentType` | body | string | Yes | 必须为 `external`（WeaveFox Pages 托管） |

响应 `{ "code": 0, "data": { ... } }` — 应用对象的关键字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `publicId` | string | 应用 ID 和子域名前缀（后续所有应用/云端点都用它） |
| `name` / `description` | string | 应用元数据 |
| `shareUrl` | string | 公开 URL，如 `https://{publicId}.app.weavefox.cn` |
| `previewUrl` | string | 预览 URL，如 `https://{publicId}.preview.weavefox.cn` |
| `isPublished` | number | 有版本部署过之后为 `1`，否则为 `0` |

### 列出应用

`GET /apps`（scope `mcp:apps:read`）

查询参数：`page`、`pageSize`（最大 100）、`keyword`（按名称/描述模糊匹配）、`agentType`、`publicId`（精确匹配）。响应 `{ "code": 0, "data": { "list": [...], "total", "page", "pageSize" } }`（每个列表项与上面的应用对象字段相同）。

### 更新应用信息

`PATCH /apps/{publicId}`（scope `mcp:apps:write`）

至少需要一个 body 字段。所有字段均可选：

| 参数 | 位置 | 类型 | 说明 |
|---|---|---|---|
| `publicId` | path | string | 当前应用 ID |
| `name` | body | string | 新名称，1–100 字符；不得包含 URL |
| `description` | body | string | 新描述，最长 500 字符；不得包含 URL |
| `newPublicId` | body | string | 新的自定义子域名，6–36 字符，仅限字母/数字/连字符；自动转小写；必须唯一 |
| `tag` | body | number | 应用标签，0–21 |
| `isPublic` | body | number | `0` = 私有，`1` = 公开 |
| `isVisible` | body | number | `0` = 从公开列表隐藏，`1` = 可见 |
| `customThumbnailUrl` | body | string \| null | 封面图 URL；`null` 重置为默认 |
| `faviconUrl` | body | string \| null | 站点 favicon URL（仅限站内上传 URL）；`null` 清除 |

响应 `{ "code": 0, "message": "Updated successfully", "data": { ... } }`（更新后的应用对象）。

SEO 友好配置：在分享应用 URL 之前，先设置 `name`、`description` 和 `newPublicId`。修改 `newPublicId` 会更新子域名，进而更新 `shareUrl` / `previewUrl`（如 `my-tool` → `https://my-tool.app.weavefox.cn`）。修改成功后，新值会成为该应用的 `publicId`：后续所有 `/apps/{publicId}/...` 或 `/cloud/apps/{publicId}/...` 调用都使用 PATCH 响应返回的 `publicId`。对已公开发布的应用修改元数据，可能在变更生效前触发内容审核。

## 服务索引

| Slug | 能力 | 参考文档 | 调用路径 |
|---|---|---|---|
| `llm` | OpenAI 兼容的对话（含 SSE 流式） | [llm.md](llm.md) | `/api/v1/cloud/llm/chat/completions` |
| `oss` | 对象存储 | [oss.md](oss.md) | `/api/v1/cloud/oss/files` |
| `moderation` | 内容审核 | [moderation.md](moderation.md) | `/api/v1/cloud/moderations` |
| `ocr` | OCR 图片识别 | [ocr.md](ocr.md) | `/api/v1/cloud/ocr/recognitions` |
| `audio` | 音频转写 | [audio.md](audio.md) | `/api/v1/cloud/audio/transcriptions` |
| `images` | 图片生成/编辑 | [images.md](images.md) | `/api/v1/cloud/images/generations` `/edits` |
| `mail` | 邮件（统一模板） | [mail.md](mail.md) | `/api/v1/cloud/mail/messages` |
| `amap` | 高德地图服务 (AMap)：地理编码 / POI / 路线 / 天气 | [amap.md](amap.md) | `/api/v1/cloud/amap/*` |
| `dingtalk-notify` | 钉钉通知（3 种形态） | [dingtalk-notify.md](dingtalk-notify.md) | `/api/v1/cloud/dingtalk-notify/*` |
| `vibe-pay` | 支付宝产品支付（Vibe Pay）：购买订单、订单确认、配额消耗（产品清单是带管理密钥的控制台调用 — 见 [vibe-pay.md](vibe-pay.md#控制台列出产品)） | [vibe-pay.md](vibe-pay.md) | `/api/v1/cloud/vibe-pay/*` |
| `agentbase` | BaaS 数据库 + 云函数 | [agentbase/](agentbase/overview.md) | 管理接口 `/api/open/v1/cloud/apps/{publicId}/agentbase` |
| `tracker` | 用户行为追踪 | [tracker.md](tracker.md) | — |
| `alipay-aipay` / `alipay-open-id` | 已注册；暂无调用端点文档 | — | — |

## agentbase 工作流

两个平面：**管理 API**（管理密钥）在开发期间初始化并演进结构；**应用运行时**是前端 SDK（指向项目 `endpoint`）加云函数 — 生成的应用代码从不调用管理 API。

BaaS（[agentbase/](agentbase/overview.md)）的服务编排顺序：

1. 启用 `agentbase` → `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project`（初始化 provisioning；服务未启用时其他 agentbase 调用返回 403，项目未初始化时返回 409）
2. 判断产品是否需要账号 — 需要 → 阅读 [agentbase/auth.md](agentbase/auth.md)（WeaveFox OAuth2 是默认推荐的登录方式；使用 `label:` 角色时创建 `roles` 表）
3. 设计并创建带权限的业务表 — [agentbase/tables.md](agentbase/tables.md)
4. 前端通过 web SDK 直接读写数据 — [agentbase/client-sdk.md](agentbase/client-sdk.md)；只有特权逻辑放进云函数 — [agentbase/functions.md](agentbase/functions.md)

迭代规则：

- **只允许新增列**（且必须可选）— 不重命名、不删除、不做迁移；要换表就新建一张
- **权限**通过 `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions` 修改；已有的 `label:` 角色保存在 `roles` 表中 — 修改角色 key 前先检查它们
- **索引**：删除后用相同的 key 重建（不支持原地编辑）
- **数据验证**走只读的 rows 端点 — 绝不通过管理 API 写数据
- **管理接口冒烟测试通过后，发布前先做一次前端金丝雀验证** — 管理执行的参数（`path`）和 web SDK 的参数（`xpath`）是同一事物的两个名字；冒烟全绿的云函数仍可能在前端每次调用时失败（[agentbase/functions.md](agentbase/functions.md)）

基本准则：

- 这些文档是平台能力和端点的唯一事实来源 — 不要假设存在未记录的能力
- 启用认证后，发布前重新检查每张表的权限 — 错误授予的权限会泄漏数据
- 敏感值从不经过 API 传输：通过名称引用敏感信息（`secretVarNames`），并先与用户确认确切的名称

## 前置条件

1. 应用必须是 **WeaveFox Pages 应用** — 通过[应用管理](#应用管理)创建；启用云服务时，其他形态的应用会被 403 拒绝
2. 持有可访问该应用的账号的**管理密钥**（所有者，或具备所需读写权限的协作者）— 在开放平台页面 `https://www.weavefox.cn/open` → **API Keys**（`/vault/open/api-keys`）创建；密钥（形如 `sk-wf-mcp-v1-…`）只在创建时展示一次，请当场复制。从 `WEAVEFOX_MANAGEMENT_KEY` 环境变量读取；若缺失，用户复制密钥并粘贴到对话中，仅限本次会话使用。绝不存入仓库。不要与云函数内平台注入的服务密钥 `WEAVEFOX_API_KEY` 混淆。

## 启用 / 停用服务

`PATCH /api/open/v1/cloud/apps/{publicId}/services/{slug}`（scope `mcp:apps:write`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | Yes | 应用 ID |
| `slug` | path | string | Yes | 服务索引中的服务 slug |
| `enabled` | body | boolean | Yes | `true` = 启用（幂等），`false` = 停用 |

响应（两个方向形状相同）：

```json
{ "slug": "llm", "state": "enabled", "quota": { "unit": "tokens", "metering": "counter", "quotas": { "tokens": { "workspace": 2000000, "app": 500000, "title": "月度 tokens 限额", "unit": "tokens" } }, "usage": { "tokens": { "workspace": 4706, "app": 1200 } }, "usageWindow": { "start": "2026-12-01T00:00:00.000Z", "end": "2027-01-01T00:00:00.000Z" }, "qps": 20, "qpm": 60 } }
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `slug` | string | 服务 slug |
| `state` | string | `enabled` 或 `disabled` — 本次调用后的状态 |
| `quota` | object | 该服务当前的配额与用量 — 与[查询配额](#查询配额)中单个服务条目形状相同 |

两个方向都是幂等的。启用使服务可被应用调用；停用使服务调用返回 403，直到重新启用。这些端点不返回任何密钥材料。agentbase 云函数内部，应用的服务密钥被注入为 `WEAVEFOX_API_KEY`，见 [agentbase/functions.md](agentbase/functions.md)。

## 读取服务状态

`GET /api/open/v1/cloud/apps/{publicId}/services`（scope `mcp:apps:read`）

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | Yes | 应用 ID |

响应 — 该应用曾启用过的每个服务各一条：

```json
{ "services": [ { "slug": "llm", "state": "enabled" }, { "slug": "oss", "state": "disabled" } ] }
```

| `state` | 含义 |
|---|---|
| `enabled` | 可调用 |
| `disabled` | 你通过停用端点（`enabled: false`）关闭的 |
| `suspended` | 被平台暂停（成本熔断 / 滥用）；无论 `enabled` 为何，每个服务调用都返回 403 |

连接详情不在此返回 — 使用各服务自己的端点（agentbase：`GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`）。列表条目只含 `slug` 和 `state`（无配额）。从未启用过的服务不在列表中。

## 控制台资源管理

管理接口是**配置治理 + 只读分析**：启用/停用服务、读取日志、配额和资源清单。内容写入只在服务调用接口，由应用的云函数持有服务密钥。

| 服务 | 端点 | Scope | 用途 |
|---|---|---|---|
| oss | `GET /api/open/v1/cloud/oss/files?publicId=` | `mcp:apps:read` | 文件清单 — 省略 `publicId` 查整个工作区 |
| vibe-pay | `GET /api/open/v1/cloud/vibe-pay/products?publicId=` | `mcp:apps:read` | 产品清单 — 省略 `publicId` 查工作区 + 个人产品；指定则查该应用可售的产品（仅应用所有者） |

各服务详情见 [oss.md](oss.md) 和 [vibe-pay.md](vibe-pay.md#控制台列出产品)。

## 调用日志

`GET /api/open/v1/cloud/logs`（scope `mcp:apps:read`）— 跨服务（llm / oss / mail / ...）的服务调用日志：每次调用的状态码、耗时和 trace id。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | query | string | No | 省略 = 你拥有的应用；指定 = 该应用（需要读权限） |
| `service` | query | string | No | 按服务过滤（如 `llm`） |
| `success` | query | string | No | `true` = 2xx 调用，`false` = 非 2xx |
| `requestId` | query | string | No | 精确的 trace id — 调用响应带有 `X-Trace-Id` 头，同一个值就是日志中的 `requestId`，因此可以从错误响应定位失败调用 |
| `limit` | query | number | No | 1–20，默认 10 |
| `offset` | query | number | No | 默认 0 |

各参数按 AND 组合。响应：`{ total, logs: [{ service, action, statusCode, success, durationMs, requestId, createdAt }] }`，按最新在前排序。`success` = 2xx 状态码；`requestId` 即 trace id。

## 服务调用

```http
POST {base}/api/v1/cloud/{...}
Authorization: Bearer <service key>
Content-Type: application/json
```

- 数据可见性跟随密钥：绑定应用的服务密钥只能看到该应用的数据（如 oss 只列出其应用的文件；mail 要求绑定应用的密钥）；工作区密钥跨应用共享
- 每个服务动作需要其对应的权限；启用服务即覆盖该服务的全部动作
- 调用按应用与工作区两级限流（各级当前 `qps`/`qpm` 见[查询配额](#查询配额)）；超过限制返回 429，响应头 `Retry-After` 携带建议等待秒数
- 响应头 `X-Trace-Id` 与用量记录中的请求关联
- 响应从不包含模型标识

## 响应形状

| 形状 | 服务 | 成功 | 失败 |
|---|---|---|---|
| REST | 除 llm 外的所有服务（服务调用 + 管理接口） | 资源**裸返回**（2xx）；成功由 HTTP 状态表达 | `{ "error": { "type", "code"?, "message", "param"? } }`（`type` 是错误类别，如 `invalid_request_error` / `authentication_error` / `permission_error` / `not_found_error` / `rate_limit_error` / `insufficient_quota` / `server_error`；也可能出现服务特有的类型，如 `content_filtered`） |
| OpenAI 兼容 | llm | chat.completion 结构 / SSE chunks | `{ "error": { message, type, code } }`；流中错误是 SSE data 帧 + `[DONE]` |

注意：apps 平面的端点（`/api/open/v1` 的 apps / versions / messages）保持 `{ "code", "data" }` 信封 — 如 [deploy.md](deploy.md) 中的 Pages 部署流程。

## 错误码

| Code | 含义 | 动作 |
|---|---|---|
| 401 | 密钥无效/过期 | 检查 Bearer 凭证 |
| 403 | 缺少 scope（服务未启用或已停用）/ 不是 Pages 应用 / 应用休眠 / 内容被拦截（`content_filtered`）/ 被平台临时停用（`service_disabled`）/ 对管理接口写入仅有只读权限 | 调用启用；检查应用状态；修改内容；申请写权限 |
| 404 | 资源不存在（如文件/云函数 id 错误）或应用不存在/不可访问（管理接口） | 先列出再重试 |
| 409 | agentbase 项目未初始化，或幂等键被复用且参数不同（vibe-pay） | 先 `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project`；vibe-pay 则复用原始参数或生成新的 `outRequestNo` |
| 429 | 限流（`rate_limit_error`）或配额耗尽（`insufficient_quota`） | 退避重试；配额耗尽则删除资源后重试 |
| 400 | 参数校验失败 / 上游业务失败（AMap 坐标非法等）/ mail 参数不支持 / URL 被安全规则拒绝 | 按报错信息修复 |
| 413 | 上传过大（oss 100MB） | 压缩或拆分 |
| 503 | 服务或依赖暂时不可用 | 重试 |
| 504 | 上游超时（LLM 240s，AMap 15s，钉钉 10s 等） | 重试 |
| 502 | 上游服务失败或返回无效响应（AMap、钉钉、mail SMTP、LLM、OCR/audio/images、OSS 上传、Vibe Pay） | 重试或按报错信息修复 |
| 500 | 内部错误 | 重试或上报 |

## 服务目录

先发现能力，再按 slug 调用 — 不要硬编码服务清单。

`GET /api/open/v1/cloud/services`（scope `mcp:apps:read`）— registry 自描述出口（AWS Service Quotas `ListServices` 同型），仅返回已接入服务：

```json
{
  "services": [
    {
      "slug": "llm",
      "label": "大模型",
      "category": "ai",
      "unit": "tokens",
      "metering": "counter",
      "rateLimited": true,
      "actions": ["chat"],
      "quotaFields": [{ "key": "tokens", "title": "月度 tokens 限额", "unit": "tokens" }]
    }
  ]
}
```

- `metering`: `counter` = 月窗累计（用量见[查询配额](#查询配额)）；`gauge` = 当前存量（oss 字节数 / agentbase 资源数）
- `rateLimited: false` = 无调用限频语义（agentbase）；其余服务的实际限频以配额响应中的 `qps`/`qpm` 为准
- `actions` = 调用动作清单（agentbase 为空 — 它走管理接口 `/api/open/v1/cloud/apps/{publicId}/agentbase`）
- `quotaFields` = 数字限额键声明（键名 / 展示名 / 量纲）；模型池等结构化策略键不在此列
- 预登记未接入的服务不出现在目录中（如 `alipay-aipay` / `alipay-open-id`）

## 查询配额

一个端点，两个深度 — 绝不在应用里硬编码配额值。

`GET /api/open/v1/cloud/quotas`（scope `mcp:apps:read`）：

- **不带 `publicId`** → **工作区视图**：每个维度的工作区级数值，附工作区级用量
- **`?publicId={publicId}`** → 该应用的**生效值**：校验读权限；每个配额字段返回两层 — `workspace`（工作区级数值）和 `app`（应用级数值；该维度无应用级含义时为 `null`）

响应形状：

```json
{
  "asOf": "2026-12-16T08:45:59.857Z",
  "services": {
    "llm": {
      "unit": "tokens",
      "metering": "counter",
      "quotas": { "tokens": { "workspace": 2000000, "app": 500000, "title": "月度 tokens 限额", "unit": "tokens" } },
      "usage": { "tokens": { "workspace": 4706, "app": 1200 } },
      "usageWindow": { "start": "2026-12-01T00:00:00.000Z", "end": "2027-01-01T00:00:00.000Z" },
      "qps": 20,
      "qpm": 60
    }
  }
}
```

- 配额值为 `0` = 该维度不受限
- 每个配额键附 `title`（展示名）与 `unit`（量纲）— UI 展示直接使用，不再本地维护映射
- `usage` 与 `quotas` 使用相同的 key，两个深度都存在：工作区视图报告工作区池，应用视图报告池和应用自身的份额
- `asOf` = 读取数值的时刻。`usageWindow` = 数值覆盖的时间段（UTC 自然月）；当用量是常驻量（如 oss 存储字节数）或资源计数（agentbase）时缺省
- 没有历史端点：每次调用回答的是"现在还有多少"，不是趋势。按调用明细用[调用日志](#调用日志)
- `quotas` 中的 `app: null` = 无应用级数值；`usage` 中的 `app` 在该维度无应用级含义时可省略（如 agentbase 的 `projects`）
- 配额键附 `appChain: "mostSpecific"` = 单值继承链（`app` ?? `workspace` ?? global ?? 缺省），`workspace` 值只是缺省来源、无池语义（如 agentbase 的 `functions`）；未声明 = 两级独立（工作区池 vs 应用分配）
- `agentbase` 省略 `qps`/`qpm`；`dingtalk-notify` 返回 `qps: 0` = 无每秒限制
- `agentbase` 的用量是资源计数，不是计量：`projects` = 工作区中的项目数，`functions` = 该应用项目中的云函数数（`functions` 在工作区视图和项目未初始化时省略）

## 与 MCP 的关系

`@weavefox/cli`（wf CLI）为应用管理和 Pages 部署提供 MCP 通道（工具式流程）。HTTP 开放 API 是唯一事实来源；CLI/MCP 是便利封装 — 语义不一致时，以 HTTP 端点为准。
