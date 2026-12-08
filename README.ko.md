# PM 작업대

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

계획부터 수락까지 여섯 에이전트 배관을 갖춘 제품 관리자 작업대

**1.7.0** · 제품 관리자 작업대: AI 에이전트 여섯 개가 파이프라인(계획 → 스토리 → 설계 → 구축 → 테스트 → 수락)을 이루고 전체 보고서를 내보낼 수 있습니다.

*초보 안내 / Onboarding*

*데스크톱 창 / Desktop window*

*캔버스 / 작업 공간 / Canvas / workspace*

*AI 검토 / AI review*

- 요구사항부터 수락까지 여섯 단계의 에이전트 파이프라인.
- 도메인을 고려한 오프라인 생성, SVG 와이어프레임, 보드, 테스트 실행, 승인.
- Markdown / HTML / PDF를 내보냅니다. 선택적 OpenAI 호환 모델은 실패 시 템플릿으로 대체됩니다.
- 인라인 AI, 문서 Q&A, 프롬프트 라이브러리, 버전 차이(소스 README를 보세요).

- Electron + Web(Vite)
- JavaScript / HTML
- Playwright(e2e)

소스는 저장소 루트에 있습니다. 이 저장소에는 설치 프로그램이 포함되지 않습니다.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron 데스크톱
npm test
```
휴대용 빌드는 exe 옆의 `PMWorkbench-data/`에 데이터를 저장합니다. 설치된 빌드는 `%APPDATA%/PMWorkbench`를 씁니다.

- [docs 디렉터리](docs/)

## 스크린샷

![초기 설정](docs/screenshots/00.png)

*초기 설정*

![데스크톱 창](docs/screenshots/electron-window-1.4.1.png)

*데스크톱 창*

![캔버스 / 작업 공간](docs/screenshots/15.png)

*캔버스 / 작업 공간*

![AI 검토](docs/screenshots/30.png)

*AI 검토*

## 기능

- 요구사항부터 수락까지 여섯 단계 에이전트 배관.
- 도메인을 고려한 오프라인 생성, SVG 와이어프레임, 보드, 테스트 실행, 승인.
- Markdown / HTML / PDF를 내보냅니다. 선택적 OpenAI 호환 모델은 실패 시 템플릿으로 대체됩니다.
- 인라인 AI, 문서 Q&A, 프롬프트 라이브러리, 버전 차이(소스 README를 보세요).

## 요구 사항

- Electron + Web(Vite)
- JavaScript / HTML
- Playwright(e2e)

## 설치

소스는 저장소 루트에 있습니다. 이 저장소에는 설치 프로그램이 포함되지 않습니다.

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron 데스크톱
npm test
```
휴대용 빌드는 exe 옆의 `PMWorkbench-data/`에 데이터를 저장합니다. 설치된 빌드는 `%APPDATA%/PMWorkbench`를 씁니다.

## 기술 스택

- Electron + Web(Vite)
- JavaScript / HTML
- Playwright(e2e)

## 기여

이슈와 풀 리퀘스트를 환영합니다. 자세한 내용은 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요. [SECURITY.md](SECURITY.md)가 있으면 그 안내에 따라 보안 문제를 비공개로 보고하고, 참여 시 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)를 지켜 주세요.

## 라이선스

이 저장소에는 LICENSE 파일이 없어 라이선스가 지정되지 않았습니다.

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

