# Banc de travail PM

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Banc de travail de chef de produit avec un pipeline de six agents du plan à l'acceptation

**1.7.0** · Un plan de travail pour chefs de produit : six agents IA forment un pipeline (plan → récits → conception → construction → test → acceptation) et peuvent exporter un rapport complet.

*Guide du débutant / Onboarding*

*Fenêtre de bureau / Desktop window*

*Toile / espace de travail / Canvas / workspace*

*Relecture IA / AI review*

- Un pipeline d'agents en six étapes, des exigences à l'acceptation.
- Génération hors ligne consciente du domaine, maquettes SVG, un tableau, exécution de tests et validation finale.
- Export Markdown / HTML / PDF. Les modèles facultatifs compatibles OpenAI basculent vers des modèles en cas d'échec.
- IA en ligne, questions-réponses sur les documents, bibliothèque d'invites et différences de version (voir le README source).

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

Les sources sont à la racine du dépôt. Ce dépôt ne contient pas d'installeurs.

```bash
npm install
npm run dev          # Web : http://localhost:5173
npm run build && npm start   # bureau Electron
npm test
```
Les constructions portables stockent les données à côté de l'exe dans `PMWorkbench-data/` ; les constructions installées utilisent `%APPDATA%/PMWorkbench`.

- [Répertoire docs](docs/)

## Captures d'écran

![Prise en main](docs/screenshots/00.png)

*Prise en main*

![Fenêtre de bureau](docs/screenshots/electron-window-1.4.1.png)

*Fenêtre de bureau*

![Canevas / espace de travail](docs/screenshots/15.png)

*Canevas / espace de travail*

![Revue IA](docs/screenshots/30.png)

*Revue IA*

## Fonctionnalités

- Un pipeline d'agents en six étapes, des exigences à l'acceptation.
- Génération hors ligne consciente du domaine, maquettes SVG, un tableau, exécution de tests et validation finale.
- Export Markdown / HTML / PDF. Les modèles facultatifs compatibles OpenAI basculent vers des modèles en cas d'échec.
- IA en ligne, questions-réponses sur les documents, bibliothèque d'invites et différences de version (voir le README source).

## Prérequis

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Installation

Les sources sont à la racine du dépôt. Ce dépôt ne contient pas d'installeurs.

```bash
npm install
npm run dev          # Web : http://localhost:5173
npm run build && npm start   # bureau Electron
npm test
```
Les constructions portables stockent les données à côté de l'exe dans `PMWorkbench-data/` ; les constructions installées utilisent `%APPDATA%/PMWorkbench`.

## Pile technique

- Electron + Web (Vite)
- JavaScript / HTML
- Playwright (e2e)

## Contribution

Les issues et les pull requests sont les bienvenues. Voir [CONTRIBUTING.md](CONTRIBUTING.md). Si [SECURITY.md](SECURITY.md) existe, signalez les problèmes de sécurité en privé selon ce document, et respectez [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) lorsque vous participez.

## Licence

Ce dépôt n'inclut pas de fichier LICENSE ; la licence n'est donc pas spécifiée.
