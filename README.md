# Flux

Flux is an AI-native, multi-workspace desktop environment built with React, Tailwind CSS, Zustand, and Express. Users can launch applications, manage floating windows, collect structured data, and dynamically generate or adapt workspaces using natural language.

## Features

- **Multi-Workspace Desktop Shell**: Independent workspaces (`Personal workspace` by default) with a TopBar workspace switcher, inline renaming, Dock with running-window indicators, and CSS-variable density modes (`comfortable`, `compact`, `focused`).
- **Floating Window Management**: Drag, resize, minimize, restore, maximize, focus, and close windows powered by `react-rnd` and Zustand (`useWindowStore`).
- **Shared Reactive Data Engine**: Centralized `useDataStore` supporting `notes`, `tasks`, and `records` datasets with live cross-component updates.
- **Composable Primitives & Layouts**:
  - **Layouts**: `Stack` and `Grid` with recursive rendering (`ComponentRenderer.jsx`) bounded by depth and child limits.
  - **Primitives**: `Text`, `Metric` (with `count`, `sum`, `average`, and `filterField`/`filterValue`), `Table` (with `sortBy`/`sortOrder` and `filterField`/`filterValue`), `Form`, `Chart` (bar chart with `groupBy` aggregation), `Progress`, `Kanban`, `Editor`, and `Checklist`.
  - **Apps**: `Notes`, `Tasks`, `Calculator`, and `ProgressDashboard`.
- **Intent-Driven AI Assistant**:
  - Supports **Auto**, **Adapt**, **New Workspace**, and **Ask** modes.
  - Routes intents across `create`, `collect_data` (dynamic missing-data forms), `adapt` (in-place operations such as `set_density`, `focus_window`, `resize_window`, `move_window`, `minimize_window`, `restore_window`, `append_components`, `update_component_tree`, or companion proposals), and `query`.
  - Includes a semantic UI compiler (`compileUIPlan.js`), response normalizer (`normalizeIntentResponse.js`), strict schema validator (`validateWorkspace.js` / `validateIntentResponse.js`), user approval workflow, and workspace-scoped undo.
- **Local Persistence & Session Recovery**: Persists workspaces, windows, and datasets in `localStorage` via Zustand `persist` middleware with hydration reconciliation and a **Reset** option in the TopBar.

## Project Structure

```text
flux/
├── client/                 # React + Vite + Tailwind CSS frontend
│   └── src/
│       ├── components/
│       │   ├── apps/       # Notes, Task, Calculator, ProgressDashboard
│       │   ├── desktop/    # Desktop, TopBar, Dock, WorkspaceSwitcher, IntentAssistantPanel, WelcomeScreen, window/
│       │   ├── layouts/    # Stack, Grid
│       │   ├── primitives/ # Text, Metric, Table, Form, Chart, Progress, Kanban, Editor, Checklist
│       │   └── renderer/   # ComponentRenderer
│       ├── hooks/          # useDataBinding
│       ├── registry/       # componentRegistry, componentSchemas
│       ├── services/       # api.js (/api/health, /api/workspace/generate, /api/workspace/intent)
│       ├── stores/         # useWorkspaceStore, useWindowStore, useDataStore, storage
│       └── workspace/      # compileUIPlan, normalizeIntentResponse, validateWorkspace, validateIntentResponse,
│                           # remapDatasetIds, executeWorkspace, executeIntentAction, getWorkspaceContext,
│                           # recoverSession, tryLocalIntent, createDemoWorkspace, createCompositeDemo
├── server/                 # Express backend + Groq LLM integration
│   └── src/
│       ├── mocks/          # mockWorkspace, mockIntent
│       ├── prompts/        # componentCatalog, workspacePrompt, intentPrompt, llmService
│       └── routes/         # workspace.js
└── shared/                 # Shared declarative component specification & contract tests
    ├── componentSpec.js
    └── componentSpec.test.mjs
```

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node v22)

### 1. Start the Backend

```bash
cd server
npm install
npm run dev
```

Configure `server/.env` with `LLM_MODE=mock` (default) or `LLM_MODE=live` with `GROQ_API_KEY` (and optional `LLM_MODEL`, `PORT`).

### 2. Start the Frontend

```bash
cd client
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:5000`.

## Scripts

- **Client**:
  - `npm run dev` — Start Vite dev server
  - `npm run build` — Production build (`vite build`)
  - `npm run lint` — Lint with `oxlint`
- **Server**:
  - `npm run dev` — Start Express server with `--watch`
  - `npm run start` — Start Express server
- **Shared Contract Tests**:
  - `node --test shared/componentSpec.test.mjs`
