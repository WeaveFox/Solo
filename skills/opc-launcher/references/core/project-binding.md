# 项目绑定（`launch.config.json`）

`launch.config.json` 是由应用开通/资源配置流程写入并随仓库提交的项目绑定。它决定项目是新建还是已有，并作为构建和部署时使用的非敏感项目标识符的唯一事实来源。

## 项目状态

任何开通或资源配置工作之前，先检查 `launch.config.json`：

- **缺失** → 新项目：创建应用、启用服务、配置资源，然后写入该文件。
- **存在且 `hostings[]` 和 `backends[]` 有效** → 已有项目：复用已绑定的应用/后端/函数，继续迭代或部署新版本。绝不创建重复应用。
- **存在但不完整或无效** → 停下来修复该文件或报告问题；不要将项目视为新项目。
- **存在但当前凭证无法访问** → 报告权限问题；不要创建新应用。

由于该文件已提交，另一台机器或新会话可以检测到已有项目并从中继续，而不是再开通一个新项目。

## Schema

```json
{
  "schemaVersion": 1,
  "project": "indie-showcase",
  "hostings": [
    {
      "provider": "weavefox-pages",
      "config": { "publicId": "indie-showcase" }
    }
  ],
  "backends": [
    {
      "provider": "weavefox-cloud",
      "capabilities": ["auth", "database", "functions"],
      "config": {
        "endpoint": "https://...",
        "projectId": "...",
        "databaseId": "...",
        "functions": { "api": "..." }
      }
    }
  ]
}
```

## 字段

| 字段 | 说明 |
|---|---|
| `schemaVersion` | 格式版本；仅在不兼容的格式变更时递增 |
| `project` | 项目标识符，也用作默认应用名 |
| `hostings[]` | 托管目标；每项包含 `provider` 和 `config` |
| `backends[]` | 后端实例；每项包含 `provider`、`capabilities` 和 `config` |
| `provider` | 由其参考文档定义的供应商标识（默认：`weavefox-pages` / `weavefox-cloud`；社区供应商在 `references/community/` 下） |
| `capabilities` | 该后端提供的能力的非空列表（`auth`、`database`、`functions`、`storage`、...） |
| `config` | 供应商特定的非敏感字段；键名由供应商的参考文档定义 |

## 规则

- 该文件由开通/资源配置流程写入；绑定不由手工编辑。
- 它是项目标识符的唯一事实来源：不要把它们镜像到 `VITE_*` / `NEXT_PUBLIC_*` 环境变量或 `.env.local`。
- 敏感信息绝不进入该文件；管理密钥和令牌保存在环境变量中。
- 前端和部署直接消费该文件。变更绑定需要重新运行开通/资源配置，并重新构建或重新部署。绑定值如何传递给供应商 API 或 CLI 由 agent 决定。
- 新增托管或后端是向数组追加一项；现有字段保持不变。
- 一个后端可提供多项能力。一项能力至多出现在一个后端条目中。
- 后端 `config.functions` 映射中的函数绑定：键匹配 `src/functions/<name>/` 中的函数名，值为已部署的 `functionId`。同名重新部署保留该 id；新增、重命名或删除函数会更新该映射。
- `hostings` 只有一项时，直接向其部署。多项时，按 `provider` 或显式选项选择一项。
- 供应商特有的原生配置文件（例如 `wrangler.toml`、`vercel.json`）保持独立，不被本文件取代。
