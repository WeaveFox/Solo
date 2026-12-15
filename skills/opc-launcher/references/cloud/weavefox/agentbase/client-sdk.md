# Client SDK — frontend data access (TablesDB)

The frontend talks to the BaaS project directly with the web SDK (**major 24**, `npm install appwrite@^24`): connection info (`endpoint` / `projectId` / `databaseId`) comes from `GET /project` (management API) or the service's `publicConfig`. Row operations are governed by table permissions (RLS) and the caller's session — frontend CRUD is the primary write path; privileged logic belongs in functions ([functions.md](functions.md)).

> **SDK version constraint (hard rule)**: client code **must** use web SDK **major 24** (`npm install appwrite@^24`) — older majors do not provide the TablesDB API used throughout these docs; other majors are not supported. Write data access code exactly as shown in the examples below.

All methods below use the **object-parameter style** (`{ key: value }`); positional parameters are deprecated in the SDK.

## Setup

```javascript
import { Client, TablesDB } from 'appwrite';

const client = new Client().setEndpoint('<PROJECT_ENDPOINT>').setProject('<PROJECT_ID>');
const tablesDB = new TablesDB(client);
```

## ID helper

```javascript
import { ID } from 'appwrite';

ID.unique();    // generate a unique row ID
ID.custom('my-id'); // use a custom ID
```

## Row operations

### Create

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

### List

```javascript
const result = await tablesDB.listRows({
  databaseId,
  tableId,
  queries: [Query.equal('title', 'Avatar'), Query.limit(25)],
  total: false, // skip total count (faster when you only need a page)
  ttl: 60,      // response cache TTL in seconds (0–86400, 0 = disabled)
});
```

### Get

```javascript
await tablesDB.getRow({
  databaseId,
  tableId,
  rowId: '<ROW_ID>',
  queries: [Query.select(['title', 'count'])], // optional field selection
});
```

### Update / Upsert

```javascript
await tablesDB.updateRow({ databaseId, tableId, rowId, data: { title: 'Updated' } });
// permissions omitted on update → inherits the row's current permissions
await tablesDB.upsertRow({ databaseId, tableId, rowId, data: { title: 'Upserted', count: 1 } });
```

### Delete

```javascript
await tablesDB.deleteRow({ databaseId, tableId, rowId });
```

### Counter columns

```javascript
await tablesDB.incrementRowColumn({ databaseId, tableId, rowId, column: 'count', value: 1, max: 100 });
await tablesDB.decrementRowColumn({ databaseId, tableId, rowId, column: 'stock', value: 1, min: 0 });
```

## Transactions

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

## Realtime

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

Subscribe to `'documents'` for all events, or an array of channels; the `Channel` builder targets a specific table/row event.

## Query helpers

### Filters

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

### Timestamp filters

```javascript
Query.createdBefore('2026-01-01T00:00:00Z');  Query.createdAfter('2025-01-01T00:00:00Z');
Query.createdBetween('2025-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
Query.updatedBefore('2026-01-01T00:00:00Z');  Query.updatedAfter('2025-01-01T00:00:00Z');
```

### Sort & pagination

```javascript
Query.orderAsc('title');    Query.orderDesc('createdAt');
Query.limit(25);            Query.offset(50);
Query.cursorAfter('<ROW_ID>'); Query.cursorBefore('<ROW_ID>'); // cursor pagination
Query.select(['title', 'count']); // field selection
```

### Logical composition

```javascript
Query.or([Query.equal('status', 'active'), Query.equal('status', 'pending')]);
Query.and([Query.equal('author', 'John'), Query.greaterThan('year', 2020)]);
Query.elemMatch('items', [Query.equal('type', 'book'), Query.greaterThan('price', 10)]);
```

## Error semantics

Permission denials surface as `401` (guest without grant) / `403` (session lacks the role); unknown query fields or malformed queries → `400`. Build error handling around these codes rather than message text.
