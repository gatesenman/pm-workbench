# Bancada de PM

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Português** · [Русский](README.ru.md)

Bancada de gestor de produto com um canal de seis agentes do plano à aceitação

**1.7.0** · Uma bancada para gestores de produto: seis agentes de IA formam um pipeline (plano → histórias → conceção → construção → teste → aceitação) e podem exportar um relatório completo.

*Guia para principiantes / Onboarding*

*Janela de ambiente de trabalho / Desktop window*

*Tela / espaço de trabalho / Canvas / workspace*

*Revisão de IA / AI review*

- Um pipeline de agentes de seis etapas, dos requisitos à aceitação.
- Geração sem ligação consciente do domínio, esquemas SVG, um quadro, execução de testes e aprovação final.
- Exportação Markdown / HTML / PDF. Os modelos opcionais compatíveis com OpenAI recorrem a modelos em caso de falha.
- IA em linha, perguntas e respostas sobre documentos, biblioteca de pedidos e diferenças de versão (ver o README do código).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

O código está na raiz do repositório. Este repositório não inclui instaladores.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # ambiente de trabalho Electron
npm test
```
As compilações portáteis guardam os dados ao lado do exe em `PMWorkbench-data/`; as compilações instaladas usam `%APPDATA%/PMWorkbench`.

- [Diretório docs](docs/)

## Capturas de ecrã

![Primeiros passos](docs/screenshots/00.png)

*Primeiros passos*

![Janela de ambiente de trabalho](docs/screenshots/electron-window-1.4.1.png)

*Janela de ambiente de trabalho*

![Tela / espaço de trabalho](docs/screenshots/15.png)

*Tela / espaço de trabalho*

![Revisão por IA](docs/screenshots/30.png)

*Revisão por IA*

## Funcionalidades

- Um canal de agentes em seis etapas, dos requisitos à aceitação.
- Geração sem ligação consciente do domínio, esquemas SVG, um quadro, execução de testes e aprovação final.
- Exportação Markdown / HTML / PDF. Os modelos opcionais compatíveis com OpenAI recorrem a modelos em caso de falha.
- IA em linha, perguntas e respostas sobre documentos, biblioteca de pedidos e diferenças de versão (ver o README do código).

## Requisitos

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Instalação

O código está na raiz do repositório. Este repositório não inclui instaladores.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # ambiente de trabalho Electron
npm test
```
As compilações portáteis guardam os dados ao lado do exe em `PMWorkbench-data/`; as compilações instaladas usam `%APPDATA%/PMWorkbench`.

## Stack tecnológica

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Contribuir

Issues e pull requests são bem-vindos. Consulte [CONTRIBUTING.md](CONTRIBUTING.md). Se existir [SECURITY.md](SECURITY.md), reporte problemas de segurança em privado conforme esse ficheiro, e siga [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) ao participar.

## Licença

Este repositório não inclui um ficheiro LICENSE, pelo que a licença não está especificada.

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

