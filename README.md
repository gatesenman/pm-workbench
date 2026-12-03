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
