# oss — 对象存储

存储、列出、删除文件。服务调用（`/api/v1/cloud/oss/*`）使用 `Authorization: Bearer <service key>`；控制台调用（`/api/open/v1/cloud/oss/files`）使用带 `mcp:apps:read` 的管理密钥。错误结构：[index.md](index.md)。

按意图划分，而非按资源划分：**服务调用接口负责内容写入**（upload、delete——应用管理自己的文件）；**管理接口是只读分析**（list，用于审计与用量对账）。

## Solo SDK（推荐）

为应用启用 OSS，然后在 Agentbase 云函数中使用 `@weavefox/solo` 的 `createOss()`。它读取平台注入的 `WEAVEFOX_API_KEY`；不要在 `envVars` 或 `secretVarNames` 中配置它，也不要从浏览器调用 OSS。

```js
import { createOss } from '@weavefox/solo';

const oss = createOss();

const uploaded = await oss.upload(file); // Pass a filename as the second argument for a Blob.

const { files, total } = await oss.list({ limit: 20, offset: 0 });

await oss.remove(uploaded.id);
```

HTTP 失败抛出 `CloudError`，含 `status`，平台 `code` 存在时一并携带。SDK 不可用时使用原始 HTTP 契约。

## 上传文件

`POST /api/v1/cloud/oss/files`

上传单个文件并返回文件对象（HTTP 200）。

参数：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `file` | form-data | file | Yes | 文件内容；multipart 字段名任意 |

约束：

- 单文件 **100 MB**；空文件被拒绝
- 扩展名：图片 / 音频 / 视频 / 文本与文档（txt md csv json xml pdf rtf）/ Office 与 WPS / OpenDocument 与 iWork / 压缩包（zip rar 7z）/ 设计源文件（psd ai eps fig sketch）/ 字体（woff woff2 ttf otf）；不接受 `html` / `js`
- `svg` 上传以 `Content-Disposition: attachment` 提供——打开 URL 会下载文件而非渲染（平台策略：svg 可嵌入脚本）。通过 `<img>` 引用 svg 不受影响
- 违反内容策略的图片文件以 403 `content_filtered` 拒绝且不存储；平台暂时无法处理图片上传时，请求以 503 `service_unavailable` 失败且文件不存储
- 上游存储失败 → 502；上游超时 → 504；文件不存储

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 文件 ID（删除端点使用） |
| `appPublicId` | string \| null | 归属应用（public id）；仅在控制台工作区级列表中填充，否则为 `null` |
| `path` | string | 存储路径 |
| `url` | string | 公开读取 URL |
| `size` | number | 大小（字节） |
| `mime` | string \| null | MIME 类型 |
| `name` | string \| null | 文件名 |
| `createdAt` | string | 上传时间（ISO 8601） |

## 列出文件

`GET /api/v1/cloud/oss/files`

列出文件，最新在前。应用绑定的密钥只能看到该应用的文件；工作区密钥只能看到工作区级上传（无应用归属的上传——绝不是应用的文件）。

参数：

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `limit` | query | number | No | 1–100，默认 20 |
| `offset` | query | number | No | 默认 0 |

响应：

| 字段 | 类型 | 说明 |
|---|---|---|
| `files` | File object[] | 文件列表，每项含文件对象字段 |
| `total` | number | 文件总数 |
| `limit` | number | 回显请求的 limit |
| `offset` | number | 回显请求的 offset |

## 删除文件

`DELETE /api/v1/cloud/oss/files/{fileId}`

删除该文件。成功返回 **204 No Content**（无响应体）；未知或格式错误的 `fileId` → 404 / 400。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `fileId` | path | string | Yes | 文件 ID |

## 控制台：列出文件

`GET /api/open/v1/cloud/oss/files`（scope `mcp:apps:read`）

一个端点，两种深度——与[配额](index.md#查询配额)相同的约定：

- **无 `publicId`** → 工作区内所有文件，跨应用加上工作区密钥上传
- **`?publicId={publicId}`** → 仅该应用的文件（需要读取权限；未知或不可访问的应用 → 404）

响应与调用列表完全一致；工作区视图中 `appPublicId` 表示文件归属的应用（应用视图中为 `null`）。停用或暂停服务不阻塞控制台列表，因此已暂停的服务仍可审计。upload 与 delete 仅是服务调用操作。

| 参数 | 位置 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| `publicId` | query | string | No | 省略 = 整个工作区；指定 = 该应用 |
| `limit` | query | number | No | 1–100，默认 20 |
| `offset` | query | number | No | 默认 0 |
