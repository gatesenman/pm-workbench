# PM-Werkbank

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Português](README.pt.md) · [Русский](README.ru.md)

Produktmanager-Werkbank mit einer Sechs-Agenten-Leitung von Plan bis Abnahme

**1.7.0** · Eine Werkbank für Produktverantwortliche: sechs KI-Agenten bilden eine Pipeline (Plan → Geschichten → Gestaltung → Bau → Test → Abnahme) und können einen vollständigen Bericht exportieren.

*Einsteigerführung / Onboarding*

*Desktop-Fenster / Desktop window*

*Leinwand / Arbeitsbereich / Canvas / workspace*

*KI-Prüfung / AI review*

- Eine sechsstufige Agenten-Pipeline von den Anforderungen bis zur Abnahme.
- Domänenbewusste Offline-Erzeugung, SVG-Drahtmodelle, eine Tafel, Testausführung und Freigabe.
- Export von Markdown / HTML / PDF. Optionale OpenAI-kompatible Modelle fallen bei einem Fehler auf Vorlagen zurück.
- Eingebettete KI, Dokument-Fragen und -Antworten, Eingabeaufforderungsbibliothek und Versionsunterschiede (siehe das Quellen-README).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

Der Quellcode liegt im Wurzelverzeichnis des Repositories. Dieses Repository enthält keine Installer.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron-Desktop
npm test
```
Tragbare Erstellungen speichern Daten neben der exe in `PMWorkbench-data/`; installierte Erstellungen verwenden `%APPDATA%/PMWorkbench`.

- [docs-Verzeichnis](docs/)

## Screenshots

![Erste Schritte](docs/screenshots/00.png)

*Erste Schritte*

![Desktop-Fenster](docs/screenshots/electron-window-1.4.1.png)

*Desktop-Fenster*

![Leinwand / Arbeitsbereich](docs/screenshots/15.png)

*Leinwand / Arbeitsbereich*

![KI-Prüfung](docs/screenshots/30.png)

*KI-Prüfung*

## Funktionen

- Eine sechsstufige Agentenleitung von den Anforderungen bis zur Abnahme.
- Domänenbewusste Offline-Erzeugung, SVG-Drahtmodelle, eine Tafel, Testausführung und Freigabe.
- Export von Markdown / HTML / PDF. Optionale OpenAI-kompatible Modelle fallen bei einem Fehler auf Vorlagen zurück.
- Eingebettete KI, Dokument-Fragen und -Antworten, Eingabeaufforderungsbibliothek und Versionsunterschiede (siehe das Quellen-README).

## Voraussetzungen

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Installation

Der Quellcode liegt im Wurzelverzeichnis des Repositories. Dieses Repository enthält keine Installer.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron-Desktop
npm test
```
Tragbare Erstellungen speichern Daten neben der exe in `PMWorkbench-data/`; installierte Erstellungen verwenden `%APPDATA%/PMWorkbench`.

## Technik

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Mitwirken

Issues und Pull Requests sind willkommen. Siehe [CONTRIBUTING.md](CONTRIBUTING.md). Falls [SECURITY.md](SECURITY.md) vorhanden ist, melden Sie Sicherheitsprobleme vertraulich gemäß dieser Datei, und halten Sie sich beim Mitwirken an [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Lizenz

Dieses Repository enthält keine LICENSE-Datei; die Lizenz ist daher nicht angegeben.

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

