# 部署：WeaveFox Pages

将前端构建产物发布为公开可访问的应用。托管、版本管理与访问控制均由 WeaveFox 管理——无需购买服务器或域名。这是与 WeaveFox Cloud 服务搭配的默认部署目标（[index.md](index.md)）。

- Base URL：`https://www.weavefox.cn/api/open/v1`
- 认证：管理密钥（Bearer——来自 `WEAVEFOX_MANAGEMENT_KEY` 或用户在对话中粘贴；在 `https://www.weavefox.cn/open` → `/vault/open/api-keys` 创建）；上传步骤使用短期令牌
- 前置条件：一个 Pages 应用；通过 [index.md](index.md#应用管理) 中的应用管理章节创建并配置（或使用 MCP 工具 `create_app` / 平台）。若修改 `newPublicId`，返回的 `publicId` 会替换旧的——后续所有版本与部署调用均使用它。应用的 `publicId` 从 `launch.config.json` 读取（[project-binding.md](core/project-binding.md)）。
- 响应格式：成功 `{ "code": 0, "data": ... }`，失败 `{ "code": number, "message": string }`

## 工作流

### ① 获取上传令牌

`POST /apps/{publicId}/upload-token`

返回短期一次性上传令牌。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | 是 | 应用 ID |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.token` | string | 一次性令牌，有效期 10 分钟；用作 ② 的 Bearer |

### ② 上传构建产物

`POST /apps/{publicId}/upload-artifact-zip`

**Bearer：使用 ① 的令牌——不是管理密钥。**

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | 是 | 应用 ID |
| `file` | form-data | file | 是 | zip 压缩包或单个 HTML 文件，**最大 5 MB** |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.artifactZipUrl` | string | 上传产物的站内 URL——③ 唯一接受的形式 |

### ③ 创建版本

`POST /apps/{publicId}/versions`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | 是 | 应用 ID |
| `artifactZipUrl` | body | string | 是 | ② 返回的站内 URL——任何外部 URL 都会被以 400 拒绝 |
| `changelog` | body | string | 是 | 版本变更日志，1–2000 字符 |
| `previewImg` | body | string | 否 | 预览截图 URL |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.version` | string | 新版本号，例如 `v1` |
| `data.fileCount` | number | 产物文件数 |
| `data.totalSize` | number | 产物总大小（字节） |

### ④ 核验版本

`GET /apps/{publicId}/versions`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | 是 | 应用 ID |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.versions` | Version object[] | 版本列表（version / releaseNotes / releasedAt / isCurrentRelease …） |
| `data.hasMore` | boolean | 是否有下一页 |
| `data.total` | number | 总数 |

### ⑤ 部署

`POST /apps/{publicId}/versions/{version}/deploy`

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | path | string | 是 | 应用 ID |
| `version` | path | string | 是 | 版本号，例如 `v1` |
| `securityCheckId` | body | string | 否 | 仅在确认安全风险后重新部署时需要 |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `data.success` | boolean | 部署结果 |
| `data.securityCheck` | object | 可选——安全扫描发现风险时返回 |
| `data.securityCheck.id` | string | 扫描 ID；确认风险后重新部署时将其作为 `securityCheckId` 传入 |
| `data.securityCheck.issues[].severity` | string | `low` / `medium` / `high` |
| `data.securityCheck.issues[].title` | string | 风险标题 |
| `data.securityCheck.issues[].description` | string | 风险描述 |
| `data.securityCheck.issues[].recommendation` | string | 修复建议 |
| `data.securityCheck.issues[].resource` | object | 受影响的资源位置（filePath, lineNumber …） |

## 产物要求

- zip 压缩包（标准静态站点产物）或**单个 HTML 文件**，**最大 5MB**（未压缩总大小 ≤ 15MB）
- 产物必须是**构建输出**（例如 Vite / Next 静态导出 `dist/`）；不要包含源代码或 node_modules

## 资产路径

产物托管在存储桶的子路径下。`index.html` 中的绝对资产引用（例如 `/assets/index.js`）会解析到桶根而非子路径，并返回 404。构建时配置**相对路径**：

- Vite：`vite.config.ts` → `base: './'`
- Next.js（静态导出）：`next.config.js` → `assetPrefix: './'`
- webpack：`output.publicPath: './'`
- Nuxt：`nuxt.config.ts` → `app.baseURL: './'`

这会将 `/assets/...` 变为 `./assets/...`，使资产在任何子路径下都能正确加载。

## CI/CD

GitHub Action：`weavefox/pages`（仓库 `https://github.com/weavefox/pages`）——对构建产物执行同样的五个步骤，适合持续部署。

从 `launch.config.json` 读取托管绑定（[project-binding.md](core/project-binding.md)）：调用部署 API 或 CLI 时使用 `hostings[]` 条目的 `provider` 与 `config` 值（`publicId` 等）。代理（agent）自行选择执行方式及值的传递方式（直接 HTTP 调用、服务商 CLI，或项目本地脚本）。若部署响应包含 `securityCheck`，审阅其中的 issues，并使用 `securityCheckId` 重新部署。

## 预览与回滚

- 版本一经创建即永久保留；`deploy` 切换线上版本 = 天然回滚（重新部署已有的版本号）
- 线上 URL 形如 `https://{publicId}.app.weavefox.cn`；预览 URL 形如 `https://{publicId}.preview.weavefox.cn`

## 与服务方案的组合

- 此部署目标与 WeaveFox Cloud 服务搭配（[index.md](index.md)）
- 完整 WeaveFox 闭环的推荐顺序：创建并配置 Pages 应用（名称 / 描述 / `publicId`）→ 启用产品所需的 WeaveFox Cloud 服务 → 构建并部署前端 → 在 agentbase 云函数中使用注入的 `WEAVEFOX_API_KEY` 调用已启用的服务
