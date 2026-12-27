# agentbase — BaaS 项目（开通与数据库）

每个应用恰好开通一个 BaaS **项目**（数据库 + 云函数）。本文件覆盖项目开通与数据库管理；表设计与权限见 [tables.md](tables.md)，前端数据访问见 [client-sdk.md](client-sdk.md)，云函数见 [functions.md](functions.md)。

> **兼容性说明**：Agentbase 提供与 Appwrite 兼容的 API — 其数据库（tables / columns / indexes）、account 与 functions API 与 Appwrite 一一对应，官方 `appwrite` web SDK 和 `node-appwrite` 服务端 SDK 无需改动即可对接。这些文档在 SDK 使用细节上不够详尽之处，适用 Appwrite 公开 SDK 文档：方法签名一致。

所有端点都是 `/api/open/v1/cloud/apps/{publicId}/agentbase/*` 下的管理接口端点（管理密钥；错误格式：[index.md](../index.md)）。

**这是开发期管理接口**：项目开通与 schema 演进，由开发者 / 工具调用。生成的应用代码**绝不**调用这些端点 — 运行时它通过 web SDK 与项目 `endpoint` 通信（[client-sdk.md](client-sdk.md)），云函数内部亦然（[functions.md](functions.md)）。

**强制顺序：先启用服务（[index.md](../index.md)）→ `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project` → 再做其他一切。** 在服务启用前，其他端点返回 403；在项目开通前，返回 409。

## 能力边界

schema 能力面被刻意设计为**仅追加（append-only）** — 没有删除表或删除列的端点，已上线的应用不会因一次 API 调用而使其引用的结构悬空：

- **表**：仅可创建；唯一可变的部分是权限（不能重命名，不能删除）
- **列**：仅追加；新列必须可为空（既有行没有它们的值）
- **索引**：可创建 + 可删除（重建代替原地修改）
- **行**：由**前端 SDK 直接**对项目端点写入，受表权限（RLS）约束 — 这是 BaaS 的核心能力；只有特权逻辑才需要云函数。管理 API 对行**只读**（用管理密钥做检查）；云函数绕过 RLS 做特权写入（[functions.md](functions.md)、[auth.md](auth.md)）

## 开通项目

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/project`

幂等：首次调用创建项目 + 默认数据库；后续调用返回同样的连接信息。每次调用还会**授予调用者 `admin` 标签**（合并、幂等 — [用户](#用户角色分配)）。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `name` | body | string | 否 | 初始数据库的名称，默认 `default`，≤ 64 字符 |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `created` | boolean | `true` = 新建；`false` = 已存在 |
| `projectId` | string | 项目 ID |
| `databaseId` | string | 默认数据库 ID |
| `endpoint` | string | 项目 API 端点（供前端直连） |

不签发任何凭证 — 前端以访客身份连接，受表权限约束。登录、用户与基于角色的访问，推荐模式见 [auth.md](auth.md)。

**前端 SDK 要求**：使用 Agentbase web SDK **主版本 24**（`npm install appwrite@^24`），它提供这些文档使用的 TablesDB API。

## 读取连接信息

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`

响应：`projectId` / `databaseId` / `endpoint`（不含 `created`）。

## 开关登录方式

`PATCH /api/open/v1/cloud/apps/{publicId}/agentbase/auth-methods`

平台支持的登录方式：WeaveFox OAuth 登录（默认可用，[auth.md](auth.md) 模式 1）与**邮箱密码**登录（默认未开启，经此端点开启/关闭）。不支持匿名登录。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `emailPassword` | body | boolean | 是 | `true` 开启邮箱密码登录，`false` 关闭 |

响应：`{ "emailPassword": boolean }`（当前状态）。需要 `APPS_WRITE` scope。仅在产品明确要求邮箱密码登录时调用（[auth.md](auth.md) 的邮箱/密码一节）。

## 读取数据库 schema

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/schema`

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mutationPolicy` | object | 每种资源的能力边界 |
| `mutationPolicy.tables` | string | `append-only` |
| `mutationPolicy.columns` | string | `append-only` |
| `mutationPolicy.indexes` | string | `create+delete` |
| `mutationPolicy.rows` | string | `read-only` — 仅限管理通道；前端行写入通过 SDK 并受表权限约束 |
| `database` | object | 数据库资源 |
| `tables` | object[] | 各表及其列 / 索引 / 权限 |
| `total` | number | 表总数 |

最多返回 25 张表，按最近更新在前；`total` 是全部表数量。

## 创建表

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `name` | body | string | 是 | 表名（≤ 64 字符）；表 ID 由它派生（小写化，非字母数字 → `_`） |
| `columns` | body | `{key, type}[]` | 否 | 列定义；类型遵循 Agentbase 列类型目录 — `string` 列创建时必须提供 `size`（[tables.md](tables.md)） |
| `indexes` | body | object[] | 否 | 索引定义（与创建索引请求相同的结构） |
| `permissions` | body | string[] | 否 | 权限表达式 `operation("role")` — 格式、roles 表与自动授予：[auth.md](auth.md) |

响应：创建的表对象（与 schema 响应中的表结构相同）。

## 添加列

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/columns`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `columns` | body | `{key, type}[]` | 是 | ≥ 1。**新列必须可为空** — 既有行没有值 |

响应：更新后的表对象。

## 更新表权限

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `permissions` | body | string[] | 是 | 权限表达式 `operation("role")`（整体替换当前权限） — [auth.md](auth.md) |

响应：更新后的表对象。

## 创建索引

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/indexes`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `key` | body | string | 是 | 索引键 |
| `type` | body | string | 是 | `key` \| `unique` \| `fulltext` |
| `attributes` | body | string[] | 是 | 索引列名，≥ 1 |

响应：创建的索引对象。索引不能原地修改 — 先删除再重建。

## 删除索引

`DELETE /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/indexes/{key}`

删除索引绝不触碰数据。

## 读取行

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/rows`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `limit` | query | number | 否 | 1–20，默认 10 |
| `offset` | query | number | 否 | 默认 0 |
| `orderBy` | query | string | 否 | 排序列 |
| `orderType` | query | string | 否 | `asc`（默认）\| `desc` |
| *任意其他参数* | query | string | 否 | **等值过滤**（`key=value`） |

过滤语义：未知字段 → 400 并返回可用字段列表；值按列类型转换（integer → number，boolean → `true`/`false`，其余为 string）。

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `total` | number | 匹配的行总数 |
| `rows` | object[] | 行数据 |

行在**此管理 API 中只读**（`mutationPolicy`）；前端通过 SDK 在表权限（RLS）下写行，云函数绕过 RLS 做特权写入。

## 用户（角色分配）

角色标签通过管理接口授予（管理操作，不涉及应用运行时逻辑）。管理员权限来自 `admin` 标签；多个用户可以持有它。`PUT /project` 会把它授予开通操作的调用者（合并、幂等），所以新项目初始有一个管理员；其他用户初始没有任何标签。通过 `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/labels` 授予或撤销该标签。要从应用内以管理员身份操作（例如初始化 roles 表），通过 WeaveFox OAuth 流程登录 — [auth.md](auth.md)。

### 列出用户

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/users`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `userId` | query | string | 否 | 用户 id 精确匹配 |
| `email` | query | string | 否 | email 精确匹配 |
| `name` | query | string | 否 | name 精确匹配 |
| `label` | query | string | 否 | 标签过滤（如 `label=admin` 列出持有 admin 标签的用户） |
| `search` | query | string | 否 | 对 `name` / `email` / `userId` 的子串匹配 |
| `limit` | query | number | 否 | 1–20，默认 10 |
| `offset` | query | number | 否 | 默认 0 |

多个参数同时给出时按 AND 组合（如 `?userId=…&label=admin` = "这个用户，且持有 admin"）。

响应：`{ total, users: [{ id, name, email, labels, createdAt }] }`。OAuth 关联用户的 email 可能为空 — 在设置 email 前，email 过滤无法匹配到他们。

### 合并更新用户标签

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/labels`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `userId` | path | string | 是 | 目标用户（如来自前端 `account.get()` 或用户列表） |
| `add` | body | string[] | 否* | 要授予的标签（如 `["admin"]`） |
| `remove` | body | string[] | 否* | 要撤销的标签 |

\* `add` / `remove` 至少一个非空，否则 400（每个数组 ≤ 50 个标签，标签 1–128 字符）。合并语义 — 既有标签保留；幂等；响应 `{ userId, labels }`。多个用户可以同时持有 `admin` — 按需逐用户授予或撤销。持有 `admin` 的用户可以管理自动 `label:admin` 授予覆盖的一切（如通过前端 SDK 初始化 `roles` 表）。

### 用户活动日志

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/logs`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `limit` | query | number | 否 | 1–20，默认 10 |
| `offset` | query | number | 否 | 默认 0 |

响应：`{ total, logs: [{ event, mode, ip, actor, time }] }` — 该用户的账号事件（如 `session.create` 登录）。

## 配额

`projects`（每个工作区）与 `functions`（每个项目）的上限由平台管理；超出 → 429。当前值：`GET /api/open/v1/cloud/quotas`（[../index.md](../index.md)）。

## 连接信息

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/project` 返回 `endpoint` / `projectId` / `databaseId` 供前端直连。服务列表端点不包含连接信息。
