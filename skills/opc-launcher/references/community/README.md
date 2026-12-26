# 社区服务

社区服务商文档扩展默认的 WeaveFox 技术栈。每个服务商有一份文档，位于 `references/community/<provider>.md`。

## 服务商文档定义的内容

- 在 `launch.config.json` 的 `hostings[]` 或 `backends[]` 下使用的服务商 slug
- 所需的 `config` 字段（仅非敏感信息的标识符）
- 设置 / 部署所需的环境变量名称（仅敏感信息名称，绝不包含值）
- 设置、部署和验证步骤
- 服务商特有的原生配置文件（例如 `wrangler.toml`、`vercel.json`、GitHub Actions）

## 规则

- 保持 `launch.config.json` 顶层 schema 不变；服务商特有字段属于该服务商的 `config`。
- 对于后端服务商，列出其承载的能力（`auth`、`database`、`functions`、`storage`、...）。
- 只加载当前任务所需的服务商文档。
