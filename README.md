# PMWorkbench

**1.7.0** · 产品经理专属工作台：6 个 AI 智能体组成流水线（规划 → 用户故事 → 设计 → 开发 → 测试 → 验收），可导出完整报告。

## 界面截图

![新手引导](docs/screenshots/00.png)

*新手引导 / Onboarding*

![桌面窗口](src/pm-workbench/docs/screenshots/electron-window-1.4.1.png)

*桌面窗口 / Desktop window*

![画布 / 工作区](docs/screenshots/15.png)

*画布 / 工作区 / Canvas / workspace*

![AI 评审](docs/screenshots/30.png)

*AI 评审 / AI review*

## 功能特性

- 六阶段智能体流水线，覆盖从需求到验收的产品工作流。
- 领域感知的离线生成、SVG 线框、看板、测试执行与签核。
- 导出 Markdown / HTML / PDF；可配置 OpenAI 兼容模型，失败时回退模板。
- 行内 AI、文档追问、提示词库与版本差异（见源码说明）。

## 技术栈

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 从源码运行

源码在 `src/pm-workbench/`。本仓库不包含安装包。

```bash
cd src/pm-workbench
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```

便携版数据在 exe 同目录 `PMWorkbench-data/`；安装版在 `%APPDATA%/PMWorkbench`。

## 文档

- [源码 README](src/pm-workbench/README.md)
- [docs 目录](src/pm-workbench/docs/)

---

## English

# PM Workbench

**1.7.0** · A product-manager workbench: six AI agents form a pipeline (plan → stories → design → build → test → acceptance) and can export a full report.

## Screenshots

![Onboarding](docs/screenshots/00.png)

*新手引导 / Onboarding*

![Desktop window](src/pm-workbench/docs/screenshots/electron-window-1.4.1.png)

*桌面窗口 / Desktop window*

![Canvas / workspace](docs/screenshots/15.png)

*画布 / 工作区 / Canvas / workspace*

![AI review](docs/screenshots/30.png)

*AI 评审 / AI review*

## Features

- A six-stage agent pipeline from requirements through acceptance.
- Domain-aware offline generation, SVG wireframes, a board, test execution, and sign-off.
- Export Markdown / HTML / PDF. Optional OpenAI-compatible models fall back to templates on failure.
- Inline AI, document Q&A, prompt library, and version diffs (see the source README).

## Tech stack

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## Getting started

Source is under `src/pm-workbench/`. This repository does not include installers.

```bash
cd src/pm-workbench
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron desktop
npm test
```

Portable builds store data next to the exe in `PMWorkbench-data/`; installed builds use `%APPDATA%/PMWorkbench`.

## Documentation

- [源码 README](src/pm-workbench/README.md)
- [docs 目录](src/pm-workbench/docs/)

