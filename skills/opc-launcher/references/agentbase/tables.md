# 表 — 设计与权限

通过管理 API 创建的表的设计参考（端点形态见 [overview.md](overview.md)）。**管理 API 是开发期结构搭建** — 应用运行时绝不调用它；所有数据访问都通过前端 SDK（[client-sdk.md](client-sdk.md)）。

## 结构规则

- **RLS 恒开启** — 每张表创建时都强制行级安全；访问完全由权限表达式决定。
- **仅追加结构**：表不能重命名或删除，列不能移除，也没有迁移。通过**添加列**（必须可为空）演进表，或新建一张表。
- 表 ID 由名称派生：小写化，非字母数字 → `_`（`"User Posts"` → `user_posts`）。
- 创建后新增的列必须是 `required: false`（required 仅适用于创建表时传入的列）。

## 列类型

| 类型 | 额外属性 | 说明 |
|---|---|---|
| `string` | `size` — **创建时必填**（省略 → 400 `Invalid or missing size for string attribute '<key>'`） | 自由文本；后续添加的列使用平台默认 size |
| `integer` | `min`, `max` | 有符号整数 |
| `float` | `min`, `max` | 小数类型 — 用 `float`，不用 `double` |
| `boolean` | | |
| `datetime` | | ISO 8601 字符串 |
| `email` | | 校验邮箱格式 |
| `ip` | | 校验 IP 地址 |
| `url` | | 校验 URL |
| `relationship` | `relatedTableId`, `relationType`（默认 `oneToOne`）, `twoWay`, `twoWayKey`, `onDelete`（默认 `cascade`） | 跨表关系 |

- 任意列都接受 `array: true`（数组型列）和 `default`。
- 不支持的类型会被拒绝，报错 `Unsupported column type: <type>`。

## 索引

| 类型 | 用途 |
|---|---|
| `key` | 供查询用的普通索引 |
| `unique` | 禁止重复 |
| `fulltext` | 文本搜索 — `Query.search` 方法**必须**使用它 |

- 索引不能原地编辑 — 删除后用相同的 key 重建。
- 为每个用于过滤或排序的列创建索引；多列查询时，复合索引（`attributes: [a, b]`）性能最优。

## 权限

表达式使用 `operation("role")` 格式 — `operation` ∈ `read` / `create` / `update` / `delete`，`role` ∈ `users`（已登录）/ `guests` / `any` / `label:<roleKey>`（对照 roles 表校验；[auth.md](auth.md)）：

| 表达式 | 含义 |
|---|---|
| `read("any")` | 公开读 |
| `create("users")` | 登录用户可创建行 |
| `read("users")` | 登录用户可读 |
| `update("label:admin")` | 管理员角色可更新 |
| `delete("label:admin")` | 管理员角色可删除 |

省略 `permissions` 时，表仅对自动授予的 `label:admin` 全集可访问。

### 两层权限

| 层 | 由谁设置 | 控制内容 |
|---|---|---|
| 表级 | 创建表 / `PUT /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/permissions` | 谁可以操作这张表 |
| 行级 | 创建行 — 创建者附加权限（前端 SDK 或云函数） | 谁可以操作某一行 |

- `create` 只在表级生效。
- `read` / `update` / `delete` 可在任一层授予 — **任意一层**的授予都允许访问。

### 典型权限设计

1. **公开内容**（如博客文章 — 任何人可读，登录用户可创建）：

```json
"permissions": ["read(\"any\")", "create(\"users\")"]
```

2. **登录用户共享**（所有登录用户可读写每一行）：

```json
"permissions": ["read(\"users\")", "create(\"users\")", "update(\"users\")", "delete(\"users\")"]
```

3. **私有行（推荐）** — 表级只授予 `create("users")`；创建者在创建时用行级权限限制每一行：

```javascript
import { Permission, Role } from 'appwrite';

await tablesDB.createRow({
  databaseId,
  tableId,
  rowId: ID.unique(),
  data,
  permissions: [
    Permission.read(Role.user(userId)),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ],
});
```

> 私有数据**不要**授予表级 `read("users")` / `update("users")` / `delete("users")`：表级授予已允许访问，行级规则无法收窄它。

4. **仅管理员**：省略 `permissions`（自动 `label:admin` 授予生效）。

## roles 表

如果使用 `label:` 角色，创建 `roles` 表并只向客户端角色授予 **read** — 角色定义不是终端用户数据（初始化与管理：[auth.md](auth.md)）。

## 管理通道的行访问

`GET /api/open/v1/cloud/apps/{publicId}/agentbase/database/tables/{tableId}/rows`（管理密钥）是**只读检查** — limit 1–20（默认 10）、offset、`orderBy` + `orderType`（`asc`/`desc`）、以及作为 query 参数的等值过滤，均对照表的列校验。应用写入走前端 SDK / 云函数，绝不走这个端点。
