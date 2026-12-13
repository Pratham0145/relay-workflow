# Nodra — Workflow Automation

A lightweight, independent workflow automation platform. Phase 1 delivers the visual workflow editor, node configuration, workflow JSON validation, and API persistence.

## Stack
- Frontend: React, TypeScript, Vite, React Flow (`@xyflow/react`)
- Backend: Python, FastAPI, Pydantic
- Development persistence: JSON file store (easy to run immediately)
- Planned production persistence: PostgreSQL; Redis workers are a later phase

## Requirements
- Python 3.11+
- Node.js 20+
- npm

## Run locally

### Backend
```bash
cd backend
python -m venv .venv
# Windows CMD:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### Frontend
In another terminal:
```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```
Open the Vite URL, usually http://localhost:5173.

## Phase 1 features
- Add Manual Trigger, HTTP Request, IF and Set nodes
- Connect nodes on a canvas
- Edit node parameters
- Validate graph structure through the backend
- Save and load workflow definitions through the API
- Export/import workflow JSON in the browser

## Workflow JSON contract
A workflow consists of `id`, `name`, `nodes`, and `edges`.
Each node has a stable `id`, a `type`, a `position`, and `parameters`.
Each edge has `id`, `source`, `target`, and optional source/target handles.

## Important security note
The Phase 1 editor does not execute arbitrary user code and does not yet store credentials. Do not expose this development server publicly. Credential encryption, authentication, tenant isolation, worker sandboxing, and production database migrations are required before production use.


## Phase 2.1
See `docs/phase-2.1.md`. Adds a synchronous development executor for Manual Trigger -> Set, an Execute button, and execution inspection. Only Manual Trigger and Set are currently executable.


## Phase 2.2 — Nodra advanced execution
See `docs/phase-2.2.md` for HTTP Request, IF/Switch branching, Merge, expressions, and updated setup instructions.


## Phase 2.3 — Execution history
See `docs/phase-2.3.md` for execution listing, filtering, and node-level input/output inspection.


## Node editor experience

- Single-click or double-click a node to open its node editor.
- Dedicated Parameters, Input, Output and Settings tabs.
- Node-specific parameter controls for HTTP Request, Set, IF, Switch and Merge.
- Drag fields from upstream execution data into parameter inputs to insert expressions.
- Test step executes the selected node and its required upstream ancestors, stopping at the selected node.
- Node output and errors are visible in the Output tab.

The Input tab uses the latest available execution data. Run the workflow once to populate upstream sample data before mapping fields.


## Frontend replacement and backend connection

The frontend in this project is the Lovable-designed three-panel workflow editor:
- Double-click a canvas node or use its hover toolbar to open the large node editor.
- INPUT shows execution data from connected upstream nodes.
- PARAMETERS provides node-specific configuration and expression mapping.
- OUTPUT shows the selected node's latest result.
- Drag a field from INPUT into an expression-capable parameter to insert a Nodra expression.
- Execute Step is available on node hover/context menu and inside the editor.

The frontend connects to `http://localhost:8000` by default. You can override it with `VITE_API_BASE_URL` in `frontend/.env`. Mock mode is opt-in only using `VITE_USE_MOCK_API=true`.

Start the backend on port 8000 and the frontend on port 5173. The backend CORS configuration allows `http://localhost:5173`.


### Frontend dependency versions

The frontend pins React and React DOM to 18.3.1, with matching React 18 type packages. Lucide and Zustand are pinned to the compatible versions used by the Lovable-generated source. This avoids npm resolving a mixed React 18/19 dependency tree.
