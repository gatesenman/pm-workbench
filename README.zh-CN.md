# PMWorkbench

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

PMWorkbench — 产品经理 AI 工作台（规划到验收流水线）

**1.7.0** · 产品经理专属工作台：6 个 AI 智能体组成流水线（规划 → 用户故事 → 设计 → 开发 → 测试 → 验收），可导出完整报告。

*新手引导 / Onboarding*

*桌面窗口 / Desktop window*

*画布 / 工作区 / Canvas / workspace*

*AI 评审 / AI review*

- 六阶段智能体流水线，覆盖从需求到验收的产品工作流。
- 领域感知的离线生成、SVG 线框、看板、测试执行与签核。
- 导出 Markdown / HTML / PDF；可配置 OpenAI 兼容模型，失败时回退模板。
- 行内 AI、文档追问、提示词库与版本差异（见源码说明）。

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

源码在仓库根目录。本仓库不包含安装包。

```bash
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```
便携版数据在 exe 同目录 `PMWorkbench-data/`；安装版在 `%APPDATA%/PMWorkbench`。

- [docs 目录](docs/)

欢迎通过 Issue 和 Pull Request 参与，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。参与时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 界面截图

![新手引导](docs/screenshots/00.png)

*新手引导*

![桌面窗口](docs/screenshots/electron-window-1.4.1.png)

*桌面窗口*

![画布 / 工作区](docs/screenshots/15.png)

*画布 / 工作区*

![AI 评审](docs/screenshots/30.png)

*AI 评审*

## 功能特性

- 六阶段智能体流水线，覆盖从需求到验收的产品工作流。
- 领域感知的离线生成、SVG 线框、看板、测试执行与签核。
- 导出 Markdown / HTML / PDF；可配置 OpenAI 兼容模型，失败时回退模板。
- 行内 AI、文档追问、提示词库与版本差异（见源码说明）。

## 运行环境

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 安装

源码在仓库根目录。本仓库不包含安装包。

```bash
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```
便携版数据在 exe 同目录 `PMWorkbench-data/`；安装版在 `%APPDATA%/PMWorkbench`。

## 技术栈

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 贡献

欢迎通过 Issue 和 Pull Request 参与，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。参与时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全

请通过 [GitHub Security Advisories](https://github.com/gatesenman/pm-workbench/security/advisories/new) 私下报告安全漏洞，不要在公开 Issue 中报告。详见 [SECURITY.md](SECURITY.md)。

## 许可证

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 版本检查与更新

- **当前版本**：见本仓库 `package.json` / `VERSION` / 应用关于对话框中的版本号。
- **检查最新版**：打开 [GitHub Releases](https://github.com/gatesenman/pm-workbench/releases/latest)，或在桌面应用中使用 **帮助 → 检查更新…**（若提供）。
- **在线更新**：桌面安装版可从关于/帮助入口下载最新 Release 安装包并打开安装；库与 CLI 请使用对应包管理器或 `git pull` 后按文档重新安装。
- **命令行检查（可选）**：

```bash
curl -s https://api.github.com/repos/gatesenman/pm-workbench/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```

## 版权说明

Copyright © 2026 gaosichun540（ken · https://x.com/gaosichun540）

