# Nodra — Workflow Editor

Frontend for the Nodra workflow automation platform: an interactive canvas, a searchable node library and a full-screen three-panel node editor (INPUT · PARAMETERS · OUTPUT) with drag-and-drop data mapping.

Built with React 19, TypeScript, Vite (TanStack Start), React Flow (`@xyflow/react`), Tailwind CSS v4 and Lucide icons.

## Install and run

Requires Node.js 20+.

```sh
npm install        # or: bun install
cp .env.example .env
npm run dev        # http://localhost:8080
```

Other scripts: `npm run build`, `npm run preview`, `npm test`.

## Connecting the FastAPI backend

Set the API base URL in `.env`:

```
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=false
```

- With `VITE_API_BASE_URL` set, the app calls the existing Nodra endpoints (`/health`, `/api/v1/workflows`, `/api/v1/workflows/{id}`, `/api/v1/workflows/validate`, `.../execute`, `.../execute-node/{node_id}`, `/api/v1/executions`, `/api/v1/executions/{id}`). The backend must allow the frontend origin (CORS).
- With it empty (or `VITE_USE_MOCK_API=true`), the app uses a clearly separated mock in `src/services/mock/` that runs workflows in the browser on a sample workflow. The toolbar shows a "Mock data" badge.

If your API uses different field names than the UI model, adjust only `src/services/api/mappers.ts`.

## Structure

```
src/
  components/
    canvas/        WorkflowCanvas, WorkflowNode, NodeContextMenu, NodeExecuteButton
    node-editor/   NodeEditorModal, InputPanel, ParametersPanel, OutputPanel,
                   ExpressionEditor, DataTree, DataTable, DataViewer
      editors/     ManualTrigger, HttpRequest, Set, If, Switch, Merge editors
    layout/        Topbar, NodeLibrary, ExecutionHistory, WorkflowSettingsDialog
    common/        shared controls, logo, status badges
  nodes/           node registry (definitions.ts) and parameter types
  services/
    api/           NodraApi interface, FastAPI client, DTO mappers
    mock/          mock API, seed workflow, browser execution engine
  store/           editor state (zustand)
  lib/             expressions, conditions, graph helpers, drag-and-drop
  routes/          / (editor) and /executions (history)
  styles.css       design tokens (theme colours)
```

## Expressions

```
{{trigger_data.customer}}
{{nodes.http_1.output.status_code}}
{{nodes.set_1.output.customer.name}}
```

Dragging a field from the INPUT panel onto a parameter inserts the matching expression.

## Adding a node type

1. Add the id to `NodeType` in `src/types/workflow.ts`.
2. Describe it in `src/nodes/definitions.ts` (label, category, icon, handles, defaults, validation).
3. Create its editor and register it in `src/components/node-editor/editors/index.ts`.
4. (Mock only) add an executor in `src/services/mock/executors.ts`.
