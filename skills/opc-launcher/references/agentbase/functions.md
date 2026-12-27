# agentbase — 云函数（部署与执行）

所有端点均为 `/api/open/v1/cloud/apps/{publicId}/agentbase/*` 下的管理接口调用（管理密钥）。项目开通见 [overview.md](overview.md)。

此处部署 / 更新 / 删除是**开发期工具**；生成的应用代码通过 Web SDK `functions.createExecution()` 执行云函数——见[前端调用链](#前端调用链)。

## 列出云函数

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions`

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `total` | number | 云函数数量 |
| `functions[].id` | string | 云函数 ID（用于更新/删除/执行） |
| `functions[].name` | string | 云函数名称 |
| `functions[].enabled` | boolean | 启用状态 |
| `functions[].runtime` | string | 运行时，如 `node-22` |
| `functions[].entrypoint` | string | 入口文件，如 `main.js` |
| `functions[].timeout` | number | 超时时间（秒） |
| `functions[].execute` | string | `users` \| `any` |
| `functions[].live` | boolean | 当前活跃部署是否为线上代码 |
| `functions[].latestDeploymentStatus` | string | `waiting` \| `processing` \| `building` \| `ready` \| `failed` |
| `functions[].envVars` | object | 明文环境变量（key → value，值可读）——包含平台注入的 `APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID` / `APPWRITE_DATABASE_ID` |
| `functions[].secretVarNames` | string[] | 敏感信息变量名（值从不返回）——包含平台注入的 `WEAVEFOX_API_KEY` |
| `functions[].$updatedAt` | string | 最后更新时间 |

## 部署云函数

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/functions`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `name` | body | string | 是 | 云函数名称，1–64 字符。部署完全同名云函数会**更新**它（不消耗新建云函数配额）；仅大小写不同的名称被拒绝（400） |
| `code` | body | string | 是 | **单个 ESM 文件**，入口 `export default async ({ req, res, log, error }) => {}`；**≤ 1 MB**（UTF-8 字节） |
| `dependencies` | body | `{pkg: version}` | 否 | 仅接受 npm registry 上的包（如 `{ "hono": "^4" }`） |
| `envVars` | body | `{key: value}` | 否 | 明文环境变量 |
| `secretVarNames` | body | string[] | 否 | 要注入的应用敏感信息名称（值由服务端解析，从不经过 API 传输） |
| `timeout` | body | number | 否 | 1–900 秒（默认 15） |
| `execute` | body | string | 否 | `users`（默认）\| `any`（匿名，如 webhooks） |

云函数权限由**平台默认授予**——无需也无法配置。执行时平台注入动态 API 密钥（`x-appwrite-key`），其作用域为固定白名单：

`rows.read` / `rows.write` / `documents.read` / `documents.write` / `users.read` / `users.write`

- `documents.*` 是 `rows.*` 的别名（同一份数据；两者均授予，任一 API 风格都可用）
- 刻意**排除**：结构变更（表 / 列 / 索引）与存储
- 部署 API **不接受**任何作用域配置；响应中的 `scopes` 字段回显固定授予

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `functionId` | string | 云函数 ID |
| `functionName` | string | 云函数名称 |
| `deploymentStatus` | string | `ready` \| `waiting` \| `processing` \| `building` \| `failed` |
| `isNew` | boolean | `true` = 该名称首次部署；`false` = 更新 |
| `secretVarNames` | string[] | 调用方指定并将注入的敏感信息名称（平台注入的名称不在其中） |
| `scopes` | string[] | **平台固定授予**（rows / documents / users 读写）——部署 API 不可配置 |

`deploymentStatus` 语义：

- `ready` — 部署调用返回前构建已完成（热重建的典型情况）
- `waiting` / `processing` / `building` — 部署**已受理**，构建仍在进行：执行前**轮询 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions`** 直到 `ready`。冷构建（首次部署、安装依赖）通常更慢——把非 `ready` 响应视为"稍后轮询"，绝不能视为失败
- 真正构建失败（代码 bug）→ HTTP 500 错误
- **执行针对云函数的活跃部署**——新构建处于 `waiting`/`processing`/`building` 期间，执行命中的仍是活跃部署的代码；等待 `ready` 后再验证变更

## 修改已部署代码

对已有云函数做代码或配置更新时使用此流程；仅改代码时不要重新执行完整项目开通。

API 从不返回上传的函数代码、依赖或已部署配置——`GET .../functions` 只暴露元数据，部署历史只暴露构建元数据。将每个云函数作为自包含目录保存在项目仓库中：

```text
src/functions/<name>/
├── index.js        # single ESM entry: export default async ({ req, res, log, error }) => {}
├── package.json    # function dependencies (npm packages)
└── function.json   # deploy config: timeout, execute, envVars, secretVarNames
```

`function.json` 示例：

```json
{
  "name": "api",
  "timeout": 30,
  "execute": "any",
  "envVars": { "API_BASE_URL": "https://api.example.com" },
  "secretVarNames": ["OPENAI_API_KEY"]
}
```

`function.json` 只存配置——绝不在其中放入敏感信息值；`secretVarNames` 列出应用敏感信息名称，`envVars` 用于非敏感值。

修改已部署代码：

1. 编辑 `index.js`（依赖变化时同时编辑 `package.json`）。
2. 调用 `POST /api/open/v1/cloud/apps/{publicId}/agentbase/functions`，携带**相同 `name`**、来自 `index.js` 的完整 `code`、来自 `package.json` 的 `dependencies` 映射，以及来自 `function.json` 的配置。完全同名部署会更新已有云函数（`isNew: false`，不消耗新建云函数配额，保持同一 `functionId`）。始终发送完整依赖映射——省略它会使构建出的云函数缺少这些包。仅大小写不同的名称被拒绝（400）。
3. 轮询 `GET .../functions` 直到 `latestDeploymentStatus` 为 `ready`。在此之前执行命中的仍是活跃部署。
4. 仅改配置时，更新 `function.json` 并使用 `PUT .../functions/{functionId}`；修改 `envVars` 或 `secretVarNames` 会触发当前代码重新部署。
5. 回滚时激活已有部署（[部署历史与回滚](#部署历史与回滚)）。
6. 路由需要登录时，用真实已登录账号从应用验证更新后的云函数；`execute: "users"` 路由无法无头验证。
7. 云函数被重命名或替换时，视为新云函数：更新项目绑定，不再需要时删除旧云函数。

## 云函数绑定

项目绑定的 `functions` 映射将前端调用关联到已部署的云函数：

- 键：云函数名称，对应 `src/functions/<name>/function.json` 中的 `name`
- 值：已部署的 `functionId`

同名重新部署保持同一 `functionId`，因此无需改动绑定。新增、重命名或删除云函数需要更新 `functions` 映射；未使用的云函数占用每项目云函数配额。

## 更新云函数配置

`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `timeout` | body | number | 否 | 1–900 秒；立即生效 |
| `execute` | body | string | 否 | `users` \| `any`；立即生效 |
| `envVars` | body | `{key: value \| null}` | 否 | 明文环境变量——**按键合并**：列出的键被设置，`null` 值删除该键，未列出的键不动 |
| `secretVarNames` | body | `{name: true \| null}` | 否 | 应用敏感信息引用——**按名称合并**，形状与 `envVars` 相同：`true` 新增/刷新该引用，`null` 移除，未列出的名称不动（值由服务端解析） |

仅传 `timeout` / `execute` 时原地更新配置，不产生新部署。对 `envVars` 或 `secretVarNames` 的非空变更**触发当前代码重新部署**——变量应用到新部署上，因此变更只有在该部署就绪后才生效。省略字段则保持不动。平台注入的变量（`APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID` / `APPWRITE_DATABASE_ID` / `WEAVEFOX_API_KEY`）在 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions` 中可见，但不能被覆盖或移除——对这些名称的写入被忽略。当前值可通过 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions` 读取（`envVars` 返回明文值；`secretVarNames` 只返回名称）。

响应：`{ functionId, functionName, timeout }`；触发重新部署时还携带 `deploymentStatus`、`envVarKeys`（写入/删除的键）和 `secretVarNames`（应用后的 name → `true`/`null` 映射，提供时才有）。

## 删除云函数

`DELETE /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}`

响应：`{ functionId, functionName }`。

## 执行云函数

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}/execution`

同步执行——**短步骤原语**（默认云函数超时 15 秒）：保持云函数快速，把长任务拆分为多个步骤。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `method` | body | string | 否 | 云函数看到的 HTTP 方法（`GET` \| `POST` \| `PUT` \| `PATCH` \| `DELETE`） |
| `path` | body | string | 否 | 云函数看到的请求路径（进入路由匹配）；**查询参数必须内嵌在此**（如 `/amap/weather?city=330100`）——没有单独的 `query` 参数，`req.query` 从中解析。查询**值以 URL 编码形式到达**（`?search=%E4%BA%91` → `req.query.search === '%E4%BA%91'`）——用作查询条件前先 `decodeURIComponent` |
| `headers` | body | `{key: value}` | 否 | 云函数看到的请求头 |
| `body` | body | string | 否 | 请求体（字符串） |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `executionId` | string | 执行 ID |
| `status` | string | 如 `completed` |
| `responseStatusCode` | number | 云函数返回的 HTTP 状态码 |
| `responseBody` | string | 云函数返回的响应体 |
| `duration` | number | 执行时长（毫秒） |
| `errors` | string[] | 执行错误（如有） |
| `logs` | string[] | 云函数日志 |

注意：`headers` 执行参数**拒绝任何以 `x-appwrite-` 开头的请求头**——用户身份无法伪造，因此**用户门控路由（`execute: "users"`、admin 标签门控）无法通过该端点无头冒烟测试**。无头验证仅限不依赖用户状态的部分；其余从前端验证（带 `onError` 加固的云函数可在 `logs` 中看到堆栈）。

## 执行历史

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}/executions`

用户触发的执行可事后审查——每条记录内联包含 `logs` / `errors`。响应不包含请求/响应体。历史保留时长由平台定义——视为有限。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `status` | query | string | 否 | `waiting` \| `processing` \| `completed` \| `failed` \| `scheduled` |
| `responseStatusCode` | query | number | 否 | 精确匹配（如 `500` 可筛出失败） |
| `requestMethod` | query | string | 否 | `GET` \| `POST` \| `PUT` \| `PATCH` \| `DELETE` |
| `limit` | query | number | 否 | 1–20，默认 10 |
| `offset` | query | number | 否 | 默认 0 |

各参数按 AND 组合。响应：`{ total, executions: [{ id, status, responseStatusCode, duration, method, path, trigger, createdAt, logs, errors }] }`。调试流程：复现失败 → 用 `status=failed` 查询列表 → 从 `errors` 读取堆栈。

## 部署历史与回滚

每次部署都会保留自己的部署记录；云函数的 `live` 代码是当前活跃的那个部署。列出与切换均为管理接口调用：

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}/deployments`

按最新优先排序。响应：`{ total, deployments: [{ id, status, activate, entrypoint, sourceSize, buildSize, buildDuration, createdAt }] }`。`activate: true` 标记当前承载流量的部署。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `limit` | query | number | 否 | 1–20，默认 10 |
| `offset` | query | number | 否 | 默认 0 |

`POST /api/open/v1/cloud/apps/{publicId}/agentbase/functions/{functionId}/deployments/{deploymentId}/activate`

将线上代码切换到该部署（回滚 = 激活已有部署）；不创建新部署。响应：`{ functionId, activeDeploymentId, latestDeploymentStatus }`。

回滚范围与限制：

- **仅代码**——环境变量不会随激活回滚
- 部署保留时长由平台定义且有限；源码须自行保管。

## 部署要点

- `dependencies` 仅接受 npm registry 上的包
- 平台自动注入：`APPWRITE_ENDPOINT` / `APPWRITE_PROJECT_ID` / `APPWRITE_DATABASE_ID`，以及 **`WEAVEFOX_API_KEY`（服务密钥）**——云函数用它调用其他云服务（llm / oss / mail / amap / dingtalk-notify ...）；这是服务密钥的唯一传递路径
- 云函数自动获得固定白名单的数据库/用户读写权限：rows / documents / **users** 读写（绝不含结构变更或存储）——这是用户管理与数据写入云函数的基础，[auth.md](auth.md) Pattern 3

## 安全

**每次部署前都会扫描代码**——被标记的代码会被拒绝，错误中列出行号、被标记的代码与修复建议。不要试图通过字符串拼接或混淆改写被标记的模式来绕过扫描（别名间接引用也会被检测到）。被拒绝的模式：

- **动态代码执行**：`eval()` / `new Function()` / `process.binding()`——直接调用、未遮蔽的全局变量，以及一跳变量别名（`const e = eval; e(...)`）
- **受限 Node 模块**：`fs`, `fs/promises`, `fs-extra`, `child_process`, `worker_threads`, `vm`
- **凭据外泄**：把 `x-appwrite-key` / `x-appwrite-user-jwt` / `WEAVEFOX_API_KEY` 返回给客户端（在 `res.json` / `res.send` 参数中），或通过 `fetch` 发送到平台外——`x-appwrite-*` 请求头只能发往 `APPWRITE_ENDPOINT`；服务密钥（`WEAVEFOX_API_KEY`）只能发往平台服务调用接口（`https://www.weavefox.cn`）。请求头名称字符串拼接与相似域名绕过（`weavefox.cn.evil.com`）同样会被检测到。
- **硬编码敏感信息字面量**：已知凭据形态（`sk-…` OpenAI、`sk-ant-…` Anthropic、`AKIA…` AWS、`ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_…` GitHub）或赋值给敏感信息命名变量的长字符串

**敏感信息纪律**：绝不能硬编码密钥或 token——将它们声明为应用敏感信息，并通过 `secretVarNames` 按名称引用（由服务端解析；值从不经过 API 传输）；`envVars` 仅用于非敏感值（如端点 URL）。**引用前先与用户确认确切的敏感信息名称**——开放 API 没有敏感信息端点，缺失或拼错的名称在运行时取不到值。若该敏感信息尚不存在，给用户直达链接——`https://www.weavefox.cn/apps/{publicId}/cloud`（应用工作区的 cloud 页面 → **敏感信息管理**；仅限控制台，开放 API 没有敏感信息端点）：用确切名称创建，然后重新部署引用同名敏感信息的云函数。

**执行安全语义**：

- 注入的作用域密钥是**项目级的，且绕过表格/行权限**——它可读取所有用户的行。行级隔离必须在你的代码中强制执行（如按调用方的 `userId` 过滤查询）；不带条件的批量调用（`updateRows` / `deleteRows`）影响整张表。
- **绝不能把 `x-appwrite-key` 或 `x-appwrite-user-jwt` 返回给客户端**，也不能转发到任何非平台端点。

## 执行上下文（`req` / `res`）

入口接收 `{ req, res, log, error }`：

| `req` 字段 | 说明 |
|---|---|
| `method` | HTTP 方法（来自执行参数 `method`） |
| `path` | 不含查询字符串的请求路径，如 `/users/abc`（来自执行参数 `path`） |
| `query` | 查询参数对象，如 `{ page: '1' }` |
| `headers` | 请求头——包含注入的 `x-appwrite-key` / `x-appwrite-user-id` / `x-appwrite-user-jwt` |
| `body` | 原始请求体——字符串，JSON 载荷时为解析后的对象 |
| `bodyText` / `bodyJson` / `bodyBinary` | 类型化请求体访问器 |
| `log` / `error` | 日志流，体现在执行响应的 `logs` / `errors` |

| `res` 方法 | 说明 |
|---|---|
| `res.json(data)` | JSON 响应 |
| `res.text(string, statusCode?)` | 纯文本响应，可带状态码 |
| `res.send(string)` | 原始响应 |

## 多端点云函数（Hono）

一个云函数服务多个路由：使用 **Hono**（业界标准的 Fetch API 路由器）替代手写的路径 `switch`。在 `dependencies` 中加入 `"hono": "^4"` 并使用适配器垫片。

```js
import { Hono } from 'hono';

const app = new Hono();
app.get('/', (c) => c.json({ ok: true }));
app.get('/hello/:name', (c) => c.json({ hello: c.req.param('name') }));
app.post('/echo', async (c) => c.json({ body: await c.req.json() }));

// Uncaught errors: stack to the execution log, message to the client — a bare
// "Internal Server Error" text is undebuggable; always ship this in multi-route functions
app.onError((err, c) => {
  c.env?.error?.('onError: ' + (err?.stack ?? String(err)));
  return c.json({ error: err?.message ?? String(err) }, 500);
});

// Adapter shim: Agentbase context {req, res} -> Web-standard Request; Response -> res
export default async (context) => {
  const { req, res, log, error } = context;
  const method = req.method ?? 'GET';
  const qs = req.query && Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
  const url = 'http://internal' + (req.path ?? '/') + qs;
  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    if (req.bodyBinary) body = req.bodyBinary;
    else if (typeof req.bodyText === 'string') body = req.bodyText;
    else if (req.bodyJson !== undefined) body = JSON.stringify(req.bodyJson);
  }
  const request = new Request(url, { method, headers: req.headers ?? {}, body });
  const response = await app.fetch(request, { log, error });
  return res.text(await response.text(), response.status);
};
```

部署声明（必须——脚手架仅预装 `node-appwrite@23.1.0`（精确固定版本），**不**捆绑 `hono`）：

```json
{ "name": "api", "dependencies": { "hono": "^4" }, "code": "<index.js source>", "timeout": 30, "execute": "any" }
```

Hono 适配器行为：

- 路由匹配执行参数 `path`（`path` 执行参数进入 Hono 路由）
- 注入的请求头到达请求上：用 `c.req.header()` 读取（如 `x-appwrite-user-id`）
- 日志：把上下文作为 Hono env 传入（`app.fetch(request, { log, error })`），路由内调用 `c.env.log()` / `c.env.error()`
- 二进制请求体通过 `req.bodyBinary` 透传
- 单端点云函数保持普通 `export default async ({ req, res }) => {}` 签名——垫片仅用于多路由代码

## 典型场景

| 场景 | 模式 |
|---|---|
| 代理 AI / 第三方 API | 用通过 `secretVarNames` 注入的密钥调用上游——密钥不会到达前端 |
| CORS / 跨域 | 目标 API 不支持 CORS → 从云函数内服务端调用 |
| 服务端数据处理 | 聚合、回调持久化、RLS 禁止前端做的跨用户写入——固定作用域授予覆盖 rows / documents / users |
| 用户管理 / 管理路由 | `Users` API 放在 `admin` 标签门控之后——[auth.md](auth.md) Pattern 3 |

## 配额

每项目云函数数量（`functions`）：资源数量配额；超出 → 429（删除云函数后重试）。当前上限：查询 `GET /api/open/v1/cloud/quotas`（[../index.md](../index.md)）。

## 前端调用链

- **前端 → 云函数**：静态 Pages 构建产物（不含任何密钥）通过 Web SDK `functions.createExecution()` 执行云函数——访问受云函数的 `execute` 权限门控。**两个通道的参数名不同**：Web SDK 中路径的对象参数是 **`xpath`**（`{ functionId, xpath, method (默认 `POST`), body, headers }`），而管理接口执行参数是 **`path`**——把 `path` 传给 Web SDK 会被静默忽略，所有执行都落在 `/`。查询参数放在 `xpath` 内
- **云函数 → 云服务**：`fetch('https://www.weavefox.cn/api/v1/cloud/…', { headers: { Authorization: 'Bearer ' + process.env.WEAVEFOX_API_KEY } })`——各服务端点见 [index.md](../index.md)
