# PM 作業台

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

計画から受け入れまでの 6 エージェント配管を持つプロダクトマネージャ作業台

**1.7.0** · プロダクトマネージャの作業台：6 つの AI エージェントがパイプライン（計画 → ストーリー → 設計 → 構築 → 試験 → 受け入れ）を組み、完全な報告を書き出せます。

*初心者案内 / Onboarding*

*デスクトップウィンドウ / Desktop window*

*キャンバス / 作業領域 / Canvas / workspace*

*AI レビュー / AI review*

- 要件から受け入れまでの 6 段階のエージェントパイプライン。
- 領域を踏まえたオフライン生成、SVG ワイヤーフレーム、ボード、試験実行、承認。
- Markdown / HTML / PDF を書き出します。任意の OpenAI 互換モデルは失敗時にテンプレートへフォールバックします。
- インライン AI、文書の質疑応答、プロンプトライブラリ、版の差分（ソース README を参照）。

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

ソースはリポジトリのルートにあります。本リポジトリにインストーラーは含まれません。

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron デスクトップ
npm test
```
ポータブル構築は exe の横の `PMWorkbench-data/` にデータを保存します。インストール済み構築は `%APPDATA%/PMWorkbench` を使います。

- [docs ディレクトリ](docs/)

## スクリーンショット

![初期設定](docs/screenshots/00.png)

*初期設定*

![デスクトップウィンドウ](docs/screenshots/electron-window-1.4.1.png)

*デスクトップウィンドウ*

![キャンバス / ワークスペース](docs/screenshots/15.png)

*キャンバス / ワークスペース*

![AI レビュー](docs/screenshots/30.png)

*AI レビュー*

## 機能

- 要件から受け入れまでの 6 段階エージェント配管。
- 領域を踏まえたオフライン生成、SVG ワイヤーフレーム、ボード、試験実行、承認。
- Markdown / HTML / PDF を書き出します。任意の OpenAI 互換モデルは失敗時にテンプレートへフォールバックします。
- インライン AI、文書の質疑応答、プロンプトライブラリ、版の差分（ソース README を参照）。

## 動作環境

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## インストール

ソースはリポジトリのルートにあります。本リポジトリにインストーラーは含まれません。

```bash
npm install
npm run dev          # Web: http://localhost:5173
npm run build && npm start   # Electron デスクトップ
npm test
```
ポータブル構築は exe の横の `PMWorkbench-data/` にデータを保存します。インストール済み構築は `%APPDATA%/PMWorkbench` を使います。

## 技術スタック

- Electron + Web（Vite）
- JavaScript / HTML
- Playwright（e2e）

## 貢献

Issue とプルリクエストを歓迎します。詳細は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。 [SECURITY.md](SECURITY.md) がある場合は、その手順に従ってセキュリティ問題を非公開で報告し、参加時は [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) を守ってください。

## ライセンス

このリポジトリには LICENSE ファイルがなく、ライセンスは未指定です。
