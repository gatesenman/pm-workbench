# PM Workbench

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Product-manager workbench with a six-agent plan-to-acceptance pipeline

**1.7.0** · A product-manager workbench: six AI agents form a pipeline (plan → stories → design → build → test → acceptance) and can export a full report.

*Beginner guide / Onboarding*

*Desktop window*

*Canvas / workspace*

*AI review*

- A six-stage agent pipeline from requirements through acceptance.
- Domain-aware offline generation, SVG wireframes, a board, test execution, and sign-off.
- Export Markdown / HTML / PDF. Optional OpenAI-compatible models fall back to templates on failure.
- Inline AI, document Q&A, prompt library, and version diffs (see the source README).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

Source is at the repository root. This repository does not include installers.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron desktop
npm test
```
Portable builds store data next to the exe in `PMWorkbench-data/`; installed builds use `%APPDATA%/PMWorkbench`.

- [docs directory](docs/)

## Screenshots

![Onboarding](docs/screenshots/00.png)

*Onboarding*

![Desktop window](docs/screenshots/electron-window-1.4.1.png)

*Desktop window*

![Canvas / workspace](docs/screenshots/15.png)

*Canvas / workspace*

![AI review](docs/screenshots/30.png)

*AI review*

## Features

- A six-stage agent pipeline from requirements through acceptance.
- Domain-aware offline generation, SVG wireframes, a board, test execution, and sign-off.
- Export Markdown / HTML / PDF. Optional OpenAI-compatible models fall back to templates on failure.
- Inline AI, document Q&A, prompt library, and version diffs (see the source README).

## Requirements

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## Installation

Source is at the repository root. This repository does not include installers.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron desktop
npm test
```
Portable builds store data next to the exe in `PMWorkbench-data/`; installed builds use `%APPDATA%/PMWorkbench`.

## Tech stack

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md), and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) when participating.

## Security

Please report vulnerabilities privately via [GitHub Security Advisories](https://github.com/gatesenman/pm-workbench/security/advisories/new). Do not open public issues for security reports. See [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT license. See the [LICENSE](LICENSE) file for details.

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

