# 场景索引

在锁定范围和技术选型之前，只阅读与产品需求匹配的场景。

| 场景 | 典型用户请求 | 工程问题 |
|---|---|---|
| [permissions.md](permissions.md) | "有些页面只有管理员能看"；"用户只能看到自己的数据"；"谁能创建/编辑/删除" | 页面权限 + 数据增删改查权限 + 角色/所有权 |
| [public-app-with-admin.md](public-app-with-admin.md) | "为用户做一个产品"；"内容我自己来管理" | 公开应用 + 管理员控制台、用户管理、管理员授权、内容状态 |
| [accounts-and-login.md](accounts-and-login.md) | "加一个登录"；"用户必须注册" | 账号策略与生命周期；使用平台账号服务 |
| [file-upload.md](file-upload.md) | "让用户上传图片/PDF" | 文件类型、大小、上传频率、存储上限、清理 |
| [payments-and-orders.md](payments-and-orders.md) | "让用户付款"；"卖一个产品/订阅" | 订单状态、支付确认、重复处理、退款 |
| [deletion-and-retention.md](deletion-and-retention.md) | "让用户删除条目"；"删除账号" | 可恢复删除 vs 永久删除、依赖关系、清理 |
| [async-notifications-and-jobs.md](async-notifications-and-jobs.md) | "当……时发邮件"；"下单时通知" | 后台投递、重试、重复、失败可见性 |
| [search-filter-pagination.md](search-filter-pagination.md) | "加搜索"；"在表格里显示所有条目" | 权限过滤搜索、筛选、排序、分页 |
| [quotas-and-cost-control.md](quotas-and-cost-control.md) | "限制用量"；"防止滥用"；"AI 要花钱" | 每用户配额、频率限制、总体预算上限 |
| [metrics-and-reporting.md](metrics-and-reporting.md) | "给我看一个仪表盘/报表" | 指标定义、时间范围、新鲜度、报表访问权限 |
| [bulk-import-export.md](bulk-import-export.md) | "上传一个 CSV/Excel"；"加导出" | 校验、重复、部分失败、导出范围 |
