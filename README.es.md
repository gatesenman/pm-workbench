# Banco de trabajo de PM

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Banco de trabajo de jefe de producto con un canal de seis agentes de plan a aceptación

**1.7.0** · Un banco de trabajo para jefes de producto: seis agentes de IA forman una canalización (plan → historias → diseño → construcción → prueba → aceptación) y pueden exportar un informe completo.

*Guía para principiantes / Onboarding*

*Ventana de escritorio / Desktop window*

*Lienzo / espacio de trabajo / Canvas / workspace*

*Revisión de IA / AI review*

- Una canalización de agentes de seis etapas desde los requisitos hasta la aceptación.
- Generación sin conexión consciente del dominio, esquemas SVG, un tablero, ejecución de pruebas y aprobación final.
- Exportación Markdown / HTML / PDF. Los modelos opcionales compatibles con OpenAI recurren a plantillas en caso de fallo.
- IA en línea, preguntas y respuestas sobre documentos, biblioteca de indicaciones y diferencias de versión (véase el README del código).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

El código está en la raíz del repositorio. Este repositorio no incluye instaladores.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # escritorio Electron
npm test
```
Las compilaciones portátiles guardan los datos junto al exe en `PMWorkbench-data/`; las compilaciones instaladas usan `%APPDATA%/PMWorkbench`.

- [Directorio docs](docs/)

## Capturas de pantalla

![Bienvenida](docs/screenshots/00.png)

*Bienvenida*

![Ventana de escritorio](docs/screenshots/electron-window-1.4.1.png)

*Ventana de escritorio*

![Lienzo / espacio de trabajo](docs/screenshots/15.png)

*Lienzo / espacio de trabajo*

![Revisión con IA](docs/screenshots/30.png)

*Revisión con IA*

## Funciones

- Un canal de agentes de seis etapas, de los requisitos a la aceptación.
- Generación sin conexión consciente del dominio, esquemas SVG, un tablero, ejecución de pruebas y aprobación final.
- Exportación Markdown / HTML / PDF. Los modelos opcionales compatibles con OpenAI recurren a plantillas en caso de fallo.
- IA en línea, preguntas y respuestas sobre documentos, biblioteca de indicaciones y diferencias de versión (véase el README del código).

## Requisitos

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Instalación

El código está en la raíz del repositorio. Este repositorio no incluye instaladores.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # escritorio Electron
npm test
```
Las compilaciones portátiles guardan los datos junto al exe en `PMWorkbench-data/`; las compilaciones instaladas usan `%APPDATA%/PMWorkbench`.

## Stack tecnológico

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Contribuir

Se aceptan incidencias y solicitudes de incorporación. Consulte [CONTRIBUTING.md](CONTRIBUTING.md). Si existe [SECURITY.md](SECURITY.md), informe los problemas de seguridad en privado según ese documento, y siga [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) al participar.

## Licencia

Este repositorio no incluye un archivo LICENSE, por lo que la licencia no está especificada.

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

