<img src="https://gw.alipayobjects.com/zos/antfincdn/R8sN%24GNdh6/language.svg" width="18" alt="Switch between English and Chinese"> **English** | [简体中文](./README.zh-CN.md)

<div align="center">
  <a href="https://weaver.weavefox.ai">
    <img height="156" align="center" src="./weavefox.svg" alt="Weaver, a framework for Vibe Coding full-stack applications, covering the entire journey from development to launch.">
  </a>
</div>

<div align="center">

# Weaver, [Frontend is Fullstack, AI-native.](https://weaver.weavefox.ai) ✨

🐠 Frontend is Fullstack, AI-native. A full-stack Vibe Coding framework for OPCs (one-person companies).

Covers the entire journey from development to launch, making Vibe Coding applications reliable, stable, and monetizable.

[![build](https://github.com/WeaveFox/Weaver/actions/workflows/build.yml/badge.svg)](https://github.com/WeaveFox/Weaver/actions/workflows/build.yml)
[![npm version](https://img.shields.io/npm/v/@weavefox/weaver.svg)](https://www.npmjs.com/package/@weavefox/weaver)
[![npm downloads](https://img.shields.io/npm/dm/@weavefox/weaver.svg)](https://www.npmjs.com/package/@weavefox/weaver)
[![Coverage Status](https://coveralls.io/repos/github/WeaveFox/Weaver/badge.svg)](https://coveralls.io/github/WeaveFox/Weaver)
[![license](https://img.shields.io/badge/license-MIT-6950a1.svg)](./LICENSE)

[Website](https://weaver.weavefox.ai) · [Docs & Examples](https://weaver.weavefox.ai/docs) · [Services Marketplace](https://weaver.weavefox.ai/services) · [Agent Skill](https://weaver.weavefox.ai/agent-skill)

<a href="https://weaver.weavefox.ai">
  <img src="https://mdn.alipayobjects.com/huamei_4qpv3u/afts/img/GJTnRYJP9nkAAAAAgCAAAAgAeocTAQFr/fmt.avif" width="100%" alt="Frontend is Fullstack, AI-native. A framework for Vibe Coding full-stack applications, covering the entire journey from development to launch, making Vibe Coding applications reliable, stable, and monetizable." />
</a>

</div>

## Features

- 💰 **<ins>15+ High-Availability Services</ins>** — Stable, free services powered by AI Coding community infrastructure and the [WeaveFox](https://www.weavefox.cn) product, covering most Vibe Coding scenarios, including payments.
- 🛡️ **<ins>Low Barrier, High Fault Tolerance</ins>** — With the SDK and Skill working together, even people with zero technical background can easily vibe-code production-ready applications.
- 👩🏻‍💻 **<ins>Automated Workflow</ins>** — Born for AI, with a fully AI-automated workflow and no blocking points end to end, unleashing generation efficiency.
- 🚀 **<ins>Agent Token Efficiency</ins>** — Optimized token usage: reduces token consumption by `63.2%` for the same application.

## Getting Started

### 🤖 Use with an Agent

> [!TIP]
> This is the recommended way to use this project: let AI help a one-person company (OPC) quickly build and launch its own ideas.

Ask your AI assistant to install the Skill:

```text
Install the opc-launcher Skill from https://github.com/WeaveFox/Weaver.
```

Or run this command in your terminal:

```bash
npx skills add https://github.com/WeaveFox/Weaver --skill opc-launcher
```

Then ask your AI assistant to build the application you want:

> Use the WeaveFox `opc-launcher` Skill to build a TODO List app with a database and a login system, where each user has their own TODO list. Once development is complete, deploy it to WeaveFox and give me the accessible URL.

When it finishes, the AI returns a free app URL hosted on WeaveFox's deployment service, accessible from the public internet.

### 👩🏻‍💻 Develop with the SDK

> [!WARNING]
> Generally not recommended. The SDK's API is designed AI-first, which is not necessarily convenient for humans.

```bash
npm install @weavefox/weaver
```

In an Agentbase cloud function with OSS enabled, list files using the service key injected by WeaveFox:

```typescript
import { createOss } from '@weavefox/weaver';

const oss = createOss();

const { files } = await oss.list({ limit: 20 });
```

## Real-World Cases

A collection of OPC applications built with Weaver, for your inspiration.

| Application                      | Description                                          |
| -------------------------------- | ---------------------------------------------------- |
| PrettyMaps | Turns OpenStreetMap data into map illustrations. [Live site](https://prettymaps.app.weavefox.cn/) · [Source code](https://github.com/hustcc/prettymaps) |
| WeaveFox 2026 Annual Report | A year in review for WeaveFox creators. [Live site](https://annual.app.weavefox.cn/) · [Source code](https://github.com/WeaveFox/annual-2026) |

## License

[MIT](./LICENSE)
