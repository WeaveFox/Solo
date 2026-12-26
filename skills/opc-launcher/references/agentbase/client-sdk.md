# Client SDK — 前端数据访问（TablesDB）

前端通过 Web SDK（**major 24**，`npm install appwrite@^24`）直接与 BaaS 项目通信：连接信息（`endpoint` / `projectId` / `databaseId`）来自 `GET /api/open/v1/cloud/apps/{publicId}/agentbase/project`。行操作受表格权限（RLS）与调用方会话约束——前端 CRUD 是主要写入路径；特权逻辑放在云函数中（[functions.md](functions.md)）。

> **SDK 版本约束（硬性规则）**：客户端代码**必须**使用 Web SDK **major 24**（`npm install appwrite@^24`），它提供这些文档中使用的 TablesDB API。数据访问代码必须完全按示例所示编写。

所有 SDK 方法使用**对象参数风格**（`{ key: value }`）。

## 初始化

```javascript
import { Client, TablesDB } from 'appwrite';

const client = new Client().setEndpoint('<PROJECT_ENDPOINT>').setProject('<PROJECT_ID>');
const tablesDB = new TablesDB(client);
```

## ID 辅助方法

```javascript
import { ID } from 'appwrite';

ID.unique();    // generate a unique row ID
ID.custom('my-id'); // use a custom ID
```

## 行操作

### 创建

```javascript
await tablesDB.createRow({
  databaseId,
  tableId,
  rowId: ID.unique(),
  data: { title: 'Hello', count: 0 },
  permissions: [Permission.read(Role.user('<USER_ID>'))], // optional row-level permissions
  transactionId: '<TRANSACTION_ID>', // optional
});
```

### 列表

```javascript
const result = await tablesDB.listRows({
  databaseId,
  tableId,
  queries: [Query.equal('title', 'Avatar'), Query.limit(25)],
  total: false, // skip total count (faster when you only need a page)
  ttl: 60,      // response cache TTL in seconds (0–86400, 0 = disabled)
});
```

### 获取

```javascript
await tablesDB.getRow({
  databaseId,
  tableId,
  rowId: '<ROW_ID>',
  queries: [Query.select(['title', 'count'])], // optional field selection
});
```

### 更新 / Upsert

```javascript
await tablesDB.updateRow({ databaseId, tableId, rowId, data: { title: 'Updated' } });
// permissions omitted on update → inherits the row's current permissions
await tablesDB.upsertRow({ databaseId, tableId, rowId, data: { title: 'Upserted', count: 1 } });
```

### 删除

```javascript
await tablesDB.deleteRow({ databaseId, tableId, rowId });
```

### 计数器列

```javascript
await tablesDB.incrementRowColumn({ databaseId, tableId, rowId, column: 'count', value: 1, max: 100 });
await tablesDB.decrementRowColumn({ databaseId, tableId, rowId, column: 'stock', value: 1, min: 0 });
```

## 事务

```javascript
const tx = await tablesDB.createTransaction({ ttl: 60 }); // optional TTL seconds

await tablesDB.createOperations({
  transactionId: tx.$id,
  operations: [
    { type: 'createRow', databaseId, tableId, rowId: ID.unique(), data: {} },
    // ...more operations, then commit:
  ],
});
await tablesDB.updateTransaction({ transactionId: tx.$id, commit: true });
// or: rollback: true
```

## 实时

```javascript
import { Realtime, Channel } from 'appwrite';

const realtime = new Realtime(client);

const subscription = await realtime.subscribe(
  Channel.tablesdb(databaseId).table(tableId).row(rowId).update(),
  (event) => console.log(event.payload),
);
await subscription.close(); // unsubscribe

realtime.onOpen(() => {});            // connected
realtime.onError((error, status) => {}); // error
realtime.onClose(() => {});           // disconnected
```

订阅 `'documents'` 可接收所有事件，或传入频道数组；`Channel` 构建器针对特定表格/行事件。

## 查询辅助方法

### 过滤器

```javascript
Query.equal('title', 'Avatar');
Query.notEqual('status', 'draft');
Query.lessThan('price', 100);          Query.lessThanEqual('price', 100);
Query.greaterThan('price', 50);        Query.greaterThanEqual('price', 50);
Query.between('price', 50, 100);       Query.notBetween('price', 50, 100);
Query.isNull('deletedAt');             Query.isNotNull('updatedAt');
Query.regex('email', '^admin@');
Query.search('content', 'keyword');    // fulltext — requires a fulltext index
Query.startsWith('name', 'App');       Query.endsWith('name', '.pdf');
Query.contains('tags', 'important');   // substring or array element
Query.containsAny('tags', ['a', 'b']); Query.containsAll('tags', ['a', 'b']);
Query.exists(['email']);               Query.notExists(['temp']);
```

### 时间戳过滤器

```javascript
Query.createdBefore('2026-01-01T00:00:00Z');  Query.createdAfter('2025-01-01T00:00:00Z');
Query.createdBetween('2025-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
Query.updatedBefore('2026-01-01T00:00:00Z');  Query.updatedAfter('2025-01-01T00:00:00Z');
```

### 排序与分页

```javascript
Query.orderAsc('title');    Query.orderDesc('createdAt');
Query.limit(25);            Query.offset(50);
Query.cursorAfter('<ROW_ID>'); Query.cursorBefore('<ROW_ID>'); // cursor pagination
Query.select(['title', 'count']); // field selection
```

### 逻辑组合

```javascript
Query.or([Query.equal('status', 'active'), Query.equal('status', 'pending')]);
Query.and([Query.equal('author', 'John'), Query.greaterThan('year', 2020)]);
Query.elemMatch('items', [Query.equal('type', 'book'), Query.greaterThan('price', 10)]);
```

## 错误语义

权限拒绝表现为 `401`（访客无授权）/ `403`（会话缺少角色）；未知查询字段或格式错误的查询 → `400`。错误处理围绕这些状态码构建，而非依赖报错文本。
