<img src="https://gw.alipayobjects.com/zos/antfincdn/R8sN%24GNdh6/language.svg" width="18" alt="Switch between English and Chinese"> [English](./README.md) | **简体中文**

<div align="center">
  <a href="https://weaver.weavefox.ai">
    <img height="156" align="center" src="./weavefox.svg" alt="Weaver，一个用于 Vibe Coding 全栈应用的框架，覆盖从开发到上线的全过程。">
  </a>
</div>

<div align="center">

# Weaver, [前端即全栈，AI 原生。](https://weaver.weavefox.ai) ✨

🐠 前端即全栈，AI 原生。面向 OPC（一人公司）的 Vibe Coding 全栈应用框架。

覆盖从开发到上线的全过程，让 Vibe Coding 应用变得可靠，稳定、可变现。

[![构建](https://github.com/WeaveFox/Weaver/actions/workflows/build.yml/badge.svg)](https://github.com/WeaveFox/Weaver/actions/workflows/build.yml)
[![npm 版本](https://img.shields.io/npm/v/@weavefox/weaver.svg)](https://www.npmjs.com/package/@weavefox/weaver)
[![npm 下载量](https://img.shields.io/npm/dm/@weavefox/weaver.svg)](https://www.npmjs.com/package/@weavefox/weaver)
[![测试覆盖率](https://coveralls.io/repos/github/WeaveFox/Weaver/badge.svg)](https://coveralls.io/github/WeaveFox/Weaver)
[![开源协议](https://img.shields.io/badge/license-MIT-6950a1.svg)](./LICENSE)

[官网](https://weaver.weavefox.ai) · [文档示例](https://weaver.weavefox.ai/docs) · [服务市场](https://weaver.weavefox.ai/services) · [Agent Skill](https://weaver.weavefox.ai/agent-skill)

<a href="https://weaver.weavefox.ai">
  <img src="https://mdn.alipayobjects.com/huamei_4qpv3u/afts/img/GJTnRYJP9nkAAAAAgCAAAAgAeocTAQFr/fmt.avif" width="100%" alt="前端即全栈，AI 原生。一个用于 Vibe Coding 全栈应用的框架，覆盖从开发到上线的全过程，让 Vibe Coding 应用变得可靠，稳定、可变现。" />
</a>

</div>

## 特性

- 💰 **<ins>15+ 高可用性服务</ins>** — 基于 AI Coding 社区基建，以及 [WeaveFox](https://www.weavefox.cn) 产品提供的稳定、免费的服务，覆盖 Vibe Coding 绝大部分场景，包括支付等。
- 🛡️ **<ins>低门槛、高容错</ins>** — 基于 SDK + Skill 配合，让 0 技术用户，也能容易 Vibe Coding 出生产可用的应用。
- 👩🏻‍💻 **<ins>自动化流程</ins>** — 为 AI 而生，追求机制的 AI 自动化流程，全程无阻塞点，释放生成效率。
- 🚀 **<ins>Agent Token 效率</ins>** — Token 效率优化，同一应用下，降低 `63.2%` 的 Token 消耗。

## 快速开始

### 🤖 在 Agent 中使用

> [!TIP]
> 这是本项目的最佳实践，基于 AI 帮助 OPC 快速构建和上线自己的灵感想法。

可以直接对 AI 助手说：

```text
帮我从 https://github.com/WeaveFox/Weaver 安装 opc-launcher Skill。
```

也可以在终端运行：

```bash
npx skills add https://github.com/WeaveFox/Weaver --skill opc-launcher
```

安装后，让 AI 助手开始做一个你想要的应用：

> 使用 WeaveFox `opc-launcher` Skill，生成一个 TODO List 应用，需要包含数据库和登录系统，区分不同用户的 TODO List，开发完成之后，发布上线到 WeaveFox，并给我可访问的地址。

执行完成之后，AI 会返回给你一个 WeaveFox 部署服务提供的免费应用地址，公网可访问。

### 👩🏻‍💻 使用 SDK 开发

一般不建议这个做，SDK 的 API 设计上是 `AI First`，对于人来使用的话， 不一定方便。

> [!WARNING]
> 一般不建议这个做，SDK 的 API 设计上是 `AI First`，对于人来使用的话， 不一定方便。

```bash
npm install @weavefox/weaver
```

在已开通 OSS 的 Agentbase 云函数中，可以直接列出文件。服务密钥由 WeaveFox 自动注入：

```typescript
import { createOss } from '@weavefox/weaver';

const oss = createOss();

const { files } = await oss.list({ limit: 20 });
```

## 真实案例

收集一些使用 Weaver 制作的 OPC 应用，给大家一些灵感。

| 应用                            | 说明                                                |
| ------------------------------- | -------------------------------------------------- |
| PrettyMaps | 将 OpenStreetMap 数据生成艺术地图。[在线访问](https://prettymaps.app.weavefox.cn/) · [开源地址](https://github.com/hustcc/prettymaps) |
| WeaveFox 2026 年度报告 | 回顾 WeaveFox 创作者的年度作品和创作高光。[在线访问](https://annual.app.weavefox.cn/) · [开源地址](https://github.com/WeaveFox/annual-2026) |


## 许可证

[MIT](./LICENSE)
