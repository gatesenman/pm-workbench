# PMWorkbench

**1.7.0** · 产品经理专属工作台：6 个 AI 智能体组成流水线（规划 → 用户故事 → 设计 → 开发 → 测试 → 验收），可导出完整报告。

## 界面截图

![新手引导](docs/screenshots/00.png)

*新手引导 / Onboarding*

![桌面窗口](docs/screenshots/electron-window-1.4.1.png)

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

源码在仓库根目录。本仓库不包含安装包。

```bash
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```
便携版数据在 exe 同目录 `PMWorkbench-data/`；安装版在 `%APPDATA%/PMWorkbench`。

## 文档

- [docs 目录](docs/)

## 贡献

欢迎通过 Issue 和 Pull Request 参与，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。参与时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 许可证

本仓库尚未附带 LICENSE 文件，许可证未指定。

---

## English

# PM Workbench

**1.7.0** · A product-manager workbench: six AI agents form a pipeline (plan → stories → design → build → test → acceptance) and can export a full report.

## Screenshots

![Onboarding](docs/screenshots/00.png)

*新手引导 / Onboarding*

![Desktop window](docs/screenshots/electron-window-1.4.1.png)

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

Source is at the repository root. This repository does not include installers.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron desktop
npm test
```
Portable builds store data next to the exe in `PMWorkbench-data/`; installed builds use `%APPDATA%/PMWorkbench`.

## Documentation

- [docs 目录](docs/)

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please report vulnerabilities privately via [SECURITY.md](SECURITY.md). This project follows [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

No LICENSE file is included in this repository; the license is unspecified.
