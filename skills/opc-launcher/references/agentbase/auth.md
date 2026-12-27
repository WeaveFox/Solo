# agentbase — 认证与角色（推荐模式）

开放 API 只提供原始的 BaaS 原语：**不会**开通内置认证服务。用户、登录与基于角色的访问由你基于 Agentbase 原生能力自行构建。本文件记录推荐模式与平台强制的边界 — 这里的一切都是指导，不是平台托管的行为。

## 平台强制边界

- 用户存放在 Agentbase **内置的用户集合**中 — 绝不创建业务用户表；前端通过 Agentbase Account API（SDK `account`）访问它。
- **支持的登录方式**：WeaveFox OAuth2（模式 1，默认推荐）与邮箱密码登录（默认未开启，经管理 API 开启，见下文）。**不支持匿名登录** — 生成的前端代码不要调用 `createAnonymousSession`；表权限的 `guests`（未登录访客）不需要登录会话，照常可用。
- **RLS 恒开启** — 每张表创建时都启用行级安全。
- **权限字符串在表创建和权限更新时校验**。格式 `operation("role")`：

  | 表达式 | 含义 |
  |---|---|
  | `read("any")` | 公开读（任何人） |
  | `create("users")` | 登录用户可创建 |
  | `update("label:admin")` | `admin` 角色可更新 |
  | `delete("label:admin")` | `admin` 角色可删除 |

  operation ∈ `read` / `create` / `update` / `delete`；role ∈ `any`（所有人）/ `users`（已登录）/ `guests`（匿名）/ `label:<roleKey>`。格式非法或未知角色 → 400。
- **`label:` 权限要求存在 roles 表** — tableId 必须正好是项目数据库中的 `roles`，且每个被引用的角色键必须作为其中一行存在。
- **`label:admin` 自动授予**：每张表自动获得 `label:admin` 的 read/create/update/delete（由平台追加）。因此空权限创建的表是**仅管理员**可访问。
- **管理员权限来自 `admin` 标签；多个用户可以持有它。** 新项目恰好有一个 — `PUT /project` 授予开通操作的调用者（合并、幂等）；其他所有人初始都没有。该标签通过已登录会话生效 — 通过 OAuth 流程（模式 1）登录后才能以管理员身份操作。通过管理接口用户端点逐用户授予或撤销（`PUT /api/open/v1/cloud/apps/{publicId}/agentbase/users/{userId}/labels`，body 为 `{"add": ["admin"]}`，[overview.md](overview.md)） — 这是管理操作，不是应用运行时逻辑。
- **行写入经由前端 SDK** 完成并受表权限约束（RLS 强制） — 管理接口行端点只读（仅用于检查）。云函数绕过 RLS 做特权写入（初始化角色行、聚合、跨用户写入）。
- **云函数执行范围（平台授予，不可配置）**：云函数以注入的受限密钥运行，覆盖 rows / documents / **users** 的读写 — 绝不覆盖结构变更（tables/columns/indexes），也绝不覆盖存储。部署 API 不接受任何范围配置。
- 绝不把管理密钥下发到前端。前端只需要 `endpoint` + `projectId`（来自 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`）。

## 模式 1 — WeaveFox OAuth2 登录（默认推荐）

需要账号体系的产品默认采用此模式：用户通过 WeaveFox 授权页登录，平台自动创建用户和会话 — 应用内不处理密码。仅在产品明确要求时才使用邮箱/密码作为替代。安装 web SDK **主版本 24**（`npm install appwrite@^24`）；`endpoint` / `projectId` 来自 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`。

### 流程

1. **发起** — 带上 CSRF `state` 把浏览器重定向到授权页：

```javascript
import { Client, Account, ID } from 'appwrite';

const client = new Client().setEndpoint('<PROJECT_ENDPOINT>').setProject('<PROJECT_ID>');
const account = new Account(client);

const state = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
sessionStorage.setItem('oauth_state', state);
const params = new URLSearchParams({
  client_id: 'weavefox-appwrite-app',
  redirect_uri: window.location.href,
  state,
});
window.location.href = 'https://www.weavefox.cn/api/oauth/authorize?' + params.toString();
```

2. **处理回调**（页面加载时，先于其他一切）：对照 `sessionStorage` 校验 `state`（CSRF），从 URL query 取 `userId` + `secret`，创建会话，清理 URL：

```javascript
const params = new URLSearchParams(window.location.search);
const state = params.get('state');
const storedState = sessionStorage.getItem('oauth_state');
if (state && storedState && state !== storedState) {
  window.history.replaceState(null, '', window.location.pathname);
} else if (state && storedState) {
  sessionStorage.removeItem('oauth_state');
}
const userId = params.get('userId');
const secret = params.get('secret');
if (userId && secret) {
  await account.createSession(userId, secret);
  window.history.replaceState(null, '', window.location.pathname);
}
```

3. **读取登录状态**（页面加载时调用）：`const user = await account.get()` — 返回用户（`$id` / `name` / `labels` / `prefs.userId` / `$createdAt` / `$updatedAt` / `status`；开通操作的调用者会看到 `labels` 包含 `admin`），访客时抛错 → 显示接好步骤 1 的登录按钮。

4. **登出**：`await account.deleteSession({ sessionId: 'current' })`。

注意：

- `client_id` 必须是保留值 **`weavefox-appwrite-app`** — 它把授权路由到平台的账号/会话签发（平台账号自动创建并关联 — 开通时为该应用的开通调用者创建，其他人在首次登录时创建）。
- `redirect_uri` 是运行回调的页面；平台以 `userId` + `secret` + `state` query 参数重定向回来。
- **本地开发**：授权入口保持在生产平台基址（`https://www.weavefox.cn`） — 即使应用本地运行，平台也是远端的。开发服务器统一跑在 `localhost`：不在应用分享域名上时，`redirect_uri` 使用**回环形式** `http://localhost:<port>/<page>?publicId=<appPublicId>` — 应用的 `publicId` 作为 query 参数（平台从中提取目标应用）。
- 角色（`labels`）的授予要么通过管理接口用户端点（owner 操作，[overview.md](overview.md)），要么通过你自己的云函数（模式 3）；`account.get()` 返回它们用于权限门控。

### 邮箱/密码（替代 — 仅在明确要求时）

仅在产品明确要求时才实现密码登录；不支持用户名/密码的**管理员**方案。

**接入前置**：邮箱密码登录默认关闭，实现前先经管理 API 开启（`APPS_WRITE` scope）：

```
PATCH /api/open/v1/cloud/apps/{publicId}/agentbase/auth-methods
{"emailPassword": true}
```

（下线时传 `false`。）

```javascript
// Register
await account.create({ userId: ID.unique(), email: 'user@example.com', password: '...', name: '用户名' });

// Login
await account.createEmailPasswordSession({ email: 'user@example.com', password: '...' });

// Current user / logout — same as the OAuth flow
```

**密码重置没有平台通路**：在你自己的云函数中实现（模式 3） — 例如把验证码存到一张带过期时间的表里，通过你自己的渠道发送（如通过 `WEAVEFOX_API_KEY` 调用 `mail` 云服务），验证码校验通过后再 `users.updatePassword`。

## 模式 2 — 基于角色的访问控制（roles 表）

通过管理 API 一次性创建 roles 表（初始化步骤） — tableId 由名称派生，最终必须正好是 `roles`：

| 列 | 类型 | 说明 |
|---|---|---|
| `key` | string | 权限中用作 `label:<key>` 的角色键 |
| `name` | string | 显示名称 |
| `description` | string | 可选 |

角色**行**由持有 `admin` 标签的用户通过前端 SDK 初始化 — 开通调用者是初始持有者（由 `PUT /project` 自动授予）：通过 WeaveFox OAuth 流程（模式 1）登录应用，确认 `account.get()` 返回的 `labels` 包含 `admin`。平台的自动 `label:admin` 授予覆盖每张表的行写入，所以不需要引导云函数。roles 表应只向客户端角色授予 **read**，除此之外**不授予任何写**（角色定义不是终端用户数据）。例如初始化 `admin`（`key: "admin"`）加业务角色（`editor` 等）。`label:` 权限引用的角色键在每次创建表 / 更新权限时都对照这些行校验。

权限表达式格式、两层权限与典型权限设计（公开 / 共享 / **私有行** / 仅管理员）：[tables.md](tables.md) 的 Permissions 部分。

## 模式 3 — 服务端认证逻辑（你自己的云函数）

通过标准流程部署云函数（[functions.md](functions.md)）。执行时平台注入受限密钥（`x-appwrite-key`），覆盖 rows / documents / **users** 的读写 — 足够做用户管理与数据写入，刻意排除结构变更与存储。执行安全语义（该密钥绕过表/行权限；绝不回显注入的 header）：[functions.md](functions.md) 的 Security 部分。

### 调用者身份与角色门控

| Header | 含义 |
|---|---|
| `x-appwrite-user-id` | 调用者的用户 ID（已登录用户触发的执行才会出现） |
| `x-appwrite-user-jwt` | 调用者的会话 JWT — 用它读取其个人资料/标签 |

- 缺少用户 header = 未认证的调用者 — 显式拒绝特权分支。
- 通过调用者自己的 JWT 读取其标签（不需要 `users` 范围）：

```javascript
import { Client, Account } from 'node-appwrite';

const me = await new Account(
  new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT)
    .setProject(process.env.APPWRITE_PROJECT_ID)
    .setJWT(req.headers['x-appwrite-user-jwt']),
).get();

if (!me.labels.includes('admin')) return res.json({ error: 'forbidden' });
```

- 用注入的密钥（`rows.read`）读取角色字典（`roles` 表）。

典型云函数职责：

- **用户管理（管理员路由）** — `Users` API（服务端 SDK，经注入密钥）：列出用户，更新 name / labels / status，重置密码（`users.updatePassword`，最少 8 字符）。用要求 `admin` 标签做门控。搜索用户：
  - `Query.contains('name' | 'email', term)` 适用于 `users.list`，包括在 `Query.or([...])` 中组合使用 — 子串匹配
  - `Query.equal('name' | 'email', …)` = 精确匹配
  - Agentbase 的 `users.list({ search })` 参数是**基于分词的全文检索**（匹配完整分词，如 `john`；中文姓名的子串可能无法按分词匹配） — **子串**搜索请改用 `Query.contains`
  - 执行通道的 query 值是 **URL 编码**的 — 作为检索词传递前先 `decodeURIComponent`
  - OAuth 关联用户在 Agentbase 用户记录中的 `email` 可能为空 — 设置 email 前，基于 email 的搜索无法匹配到他们

```javascript
// User search + role grant (inside an admin-gated route)
import { Client, Users, Query } from 'node-appwrite';

const users = new Users(
  new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT)
    .setProject(process.env.APPWRITE_PROJECT_ID)
    .setKey(req.headers['x-appwrite-key']),
);

// 搜索：执行通道的 query 值是 URL 编码的，先解码再作为检索词
const term = decodeURIComponent(req.query.search ?? '');
const page = await users.list({
  queries: [Query.or([Query.contains('name', term), Query.contains('email', term)])],
});

// labels 更新是整体替换：先读后合并，盲写会抹掉既有标签（如默认的 normal）
const user = await users.get({ userId: targetUserId });
const labels = Array.from(new Set([...(user.labels ?? []), 'admin']));
await users.updateLabels({ userId: targetUserId, labels });
```
- **行写入** — 代表已登录用户创建行并附加行级权限（`Permission.read(Role.user(userId))` / update / delete）；向 `roles` 插入角色行。
- **密码重置** — 验证码流程：把验证码存到带过期时间的表里，通过你自己的渠道发送，校验通过后 `users.updatePassword`。

按路由形态选择云函数的 `execute` 模式：`users`（默认）要求已登录调用者；`any` 用于匿名端点，如带验证码的注册。
