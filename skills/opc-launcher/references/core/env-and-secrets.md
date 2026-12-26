# 环境变量与敏感信息卫生

配置错误或泄露的环境变量是生产构建损坏和安全事件的第一大原因。在每个项目上强制执行这些规则。

## 1. 严格的客户端/服务端隔离
- **浏览器暴露的变量**（打包进客户端 JS；任何人都可见）：
  - Vite：必须以 `VITE_` 开头（如 `VITE_WEAVEFOX_APP_ID`）
  - Next.js：必须以 `NEXT_PUBLIC_` 开头
- **项目绑定标识符**（`publicId`、agentbase 的 `endpoint` / `projectId` / `databaseId`、函数 ID）存放在 `launch.config.json` 中——[project-binding.md](project-binding.md)。不要把它们镜像为 `VITE_*` / `NEXT_PUBLIC_*` 环境变量或写入 `.env.local`。
- **仅服务端的敏感信息**（私有 API 密钥、webhook 签名密钥、管理员令牌）：
  - **绝不**以 `VITE_` 或 `NEXT_PUBLIC_` 为前缀。
  - 只能在 Agentbase 云函数内部访问。
  - 如果应用是纯静态（`dist/` 或 `out/`）且需要密钥，不要把密钥放进前端环境变量——将该调用经由 WeaveFox Cloud 上的 Agentbase 云函数转发，那里会注入 `WEAVEFOX_API_KEY`。

## 2. 仓库与文件规则
1. **绝不硬编码敏感信息**到源文件、配置文件或客户端打包产物中。
2. **将本地环境变量文件加入 .gitignore**：确保 `.env`、`.env.local` 和 `.env.*.local` 在 `.gitignore` 中。
3. **维护 `.env.example`**：代码中只要引用了新的环境变量，立即把该键连同占位注释加入 `.env.example`。只列出实际从环境读取的键；项目绑定属于 `launch.config.json`。

## 3. 部署前同步清单
运行第 4 阶段部署之前：
- [ ] 将 `.env.example` 与本地 `.env` 对比——确认代码中不存在未登记的变量。
- [ ] 确认所有必需的生产值已在目标托管平台（Preview & Production 环境）设置。
- [ ] 验证构建出的静态产物（`dist/` 或 `out/`）中不出现私钥。
