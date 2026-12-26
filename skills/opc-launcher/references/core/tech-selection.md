# 技术选型（第 1 阶段）

第 1 阶段在任何应用代码编写之前锁定**三个耦合的维度**。每个维度都从**用户明说的需求**决定——受众地区、所需功能、技术栈偏好、运维预算——而不是从预设偏好出发。

## 1. 前端技术栈

| 需求信号 | 技术栈 / 模式 |
| :--- | :--- |
| 纯静态内容或工具站点，构建与发布最快 | Vite 静态（`dist/`） |
| 有 SEO 需求的内容站点，无服务端逻辑 | Next.js 静态导出（`out/`） |
| 需要 SSR / API routes / Server Actions | 静态托管不支持——改用静态前端，并把特权逻辑移到 agentbase 云函数 |

框架模式、目录布局和硬性构建规则阅读 `stack-baseline.md`。

## 2. 后端服务

| 需求信号 | 后端 |
| :--- | :--- |
| 需要账号 / 数据库 / 存储 / AI / 支付能力而不自建后端基础设施 | **WeaveFox Cloud**——先阅读 `references/index.md` |
| 无需后端 | 无（纯静态） |

## 3. 托管与发布目标

所有产品都部署到 **WeaveFox Pages**——`references/deploy.md`。它托管静态前端构建；后端能力运行在 WeaveFox Cloud 服务上。

## 选型规则

1. **需求优先**：提出任何方案前先阅读用户的实际需求——每行映射一个需求信号，而不是平台偏好。把这些信号翻译成大白话的产品问题；绝不问用户选择框架、托管、SSR、API routes 或部署模式。
2. **用户沉默时的默认**：如果用户未提出特殊要求也未表达技术栈偏好，默认采用 WeaveFox 方案——**WeaveFox Cloud（后端）+ WeaveFox Pages（托管）**，配静态前端（默认 Vite；需要 SEO 时用 Next.js 静态导出）。用一句话说明该理由，并允许用户更改。
3. **耦合规则**：
   - 静态托管强制 Next.js 使用 `output: 'export'`（`out/`）；敏感信息放在托管云服务内，而不是 Next.js API routes 中。
   - 服务端逻辑放在 agentbase 云函数中，不放前端。
   - WeaveFox 后端与 WeaveFox Pages 配对（应用共享域名 + 原生云服务集成）。
4. **每次运行只锁定一次**：锁定三个维度之前，阅读 `references/scenarios/index.md` 和匹配的场景；锁定之后，只加载 `references/deploy.md`。
