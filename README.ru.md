# Рабочая среда PM

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · **Русский**

Рабочая среда продакт-менеджера с конвейером из шести агентов от плана до приёмки

**1.7.0** · Рабочий стол менеджера продукта: шесть агентов ИИ образуют конвейер (план → истории → дизайн → сборка → тест → приёмка) и могут экспортировать полный отчёт.

*Ввод для новичков / Onboarding*

*Окно рабочего стола / Desktop window*

*Холст / рабочая область / Canvas / workspace*

*Проверка ИИ / AI review*

- Шестиэтапный конвейер агентов от требований до приёмки.
- Офлайн-генерация с учётом предметной области, каркасы SVG, доска, выполнение тестов и утверждение.
- Экспорт Markdown / HTML / PDF. Необязательные модели, совместимые с OpenAI, при сбое откатываются на шаблоны.
- Встроенный ИИ, вопросы и ответы по документам, библиотека подсказок и различия версий (см. исходный README).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

Исходный код в корне репозитория. В этом репозитории установщиков нет.

```bash
npm install
npm run dev          # Веб: http://localhost:5173
npm run build && npm start   # рабочий стол Electron
npm test
```
Переносимые сборки хранят данные рядом с exe в `PMWorkbench-data/`; установленные сборки используют `%APPDATA%/PMWorkbench`.

- [Каталог docs](docs/)

## Снимки экрана

![Начальная настройка](docs/screenshots/00.png)

*Начальная настройка*

![Окно рабочего стола](docs/screenshots/electron-window-1.4.1.png)

*Окно рабочего стола*

![Холст / рабочее пространство](docs/screenshots/15.png)

*Холст / рабочее пространство*

![Проверка ИИ](docs/screenshots/30.png)

*Проверка ИИ*

## Возможности

- Шестиэтапный конвейер агентов от требований до приёмки.
- Офлайн-генерация с учётом предметной области, каркасы SVG, доска, выполнение тестов и утверждение.
- Экспорт Markdown / HTML / PDF. Необязательные модели, совместимые с OpenAI, при сбое откатываются на шаблоны.
- Встроенный ИИ, вопросы и ответы по документам, библиотека подсказок и различия версий (см. исходный README).

## Требования

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Установка

Исходный код в корне репозитория. В этом репозитории установщиков нет.

```bash
npm install
npm run dev          # Веб: http://localhost:5173
npm run build && npm start   # рабочий стол Electron
npm test
```
Переносимые сборки хранят данные рядом с exe в `PMWorkbench-data/`; установленные сборки используют `%APPDATA%/PMWorkbench`.

## Технологии

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Участие

Приветствуются обращения и запросы на слияние. См. [CONTRIBUTING.md](CONTRIBUTING.md). Если есть [SECURITY.md](SECURITY.md), сообщайте о проблемах безопасности конфиденциально по описанной там процедуре и соблюдайте [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Лицензия

В этом репозитории нет файла LICENSE, поэтому лицензия не указана.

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

