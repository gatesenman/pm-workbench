# PMWorkbench

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

PMWorkbench — 產品經理 AI 工作檯（規劃到驗收流水線）

**1.7.0** · 產品經理專屬工作檯：6 個 AI 智能體組成流水線（規劃 → 使用者故事 → 設計 → 開發 → 測試 → 驗收），可匯出完整報告。

*新手引導 / Onboarding*

*桌面窗口 / Desktop window*

*畫布 / 工作區 / Canvas / workspace*

*AI 評審 / AI review*

- 六階段智能體流水線，覆蓋從需求到驗收的產品工作流。
- 領域感知的離線生成、SVG 線框、看板、測試執行與籤核。
- 匯出 Markdown / HTML / PDF；可配置 OpenAI 相容模型，失敗時回退模板。
- 行內 AI、文檔追問、提示詞庫與版本差異（見源碼說明）。

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

源碼在倉庫根目錄。本倉庫不包含安裝包。

```bash
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```
便攜版資料在 exe 同目錄 `PMWorkbench-data/`；安裝版在 `%APPDATA%/PMWorkbench`。

- [docs 目錄](docs/)

歡迎通過 Issue 和 Pull Request 參與，詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。安全問題請按 [SECURITY.md](SECURITY.md) 私下報告。參與時請遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

本專案使用 MIT 授權條款。詳見 [LICENSE](LICENSE) 檔案。

## 介面截圖

![新手引導](docs/screenshots/00.png)

*新手引導*

![桌面窗口](docs/screenshots/electron-window-1.4.1.png)

*桌面窗口*

![畫布 / 工作區](docs/screenshots/15.png)

*畫布 / 工作區*

![AI 評審](docs/screenshots/30.png)

*AI 評審*

## 功能特色

- 六階段智能體流水線，覆蓋從需求到驗收的產品工作流。
- 領域感知的離線生成、SVG 線框、看板、測試執行與籤核。
- 匯出 Markdown / HTML / PDF；可配置 OpenAI 相容模型，失敗時回退模板。
- 行內 AI、文檔追問、提示詞庫與版本差異（見源碼說明）。

## 執行環境

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 安裝

源碼在倉庫根目錄。本倉庫不包含安裝包。

```bash
npm install
npm run dev          # Web：http://localhost:5173
npm run build && npm start   # Electron 桌面版
npm test
```
便攜版資料在 exe 同目錄 `PMWorkbench-data/`；安裝版在 `%APPDATA%/PMWorkbench`。

## 技術棧

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 貢獻

歡迎透過 Issue 和 Pull Request 參與，詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。安全問題請按 [SECURITY.md](SECURITY.md) 私下回報。參與時請遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全性

請透過 [GitHub Security Advisories](https://github.com/gatesenman/pm-workbench/security/advisories/new) 私下回報安全漏洞，不要在公開 Issue 中回報。詳見 [SECURITY.md](SECURITY.md)。

## 授權條款

本專案使用 MIT 授權條款。詳見 [LICENSE](LICENSE) 檔案。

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

