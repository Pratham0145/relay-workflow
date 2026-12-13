# Phase 2.4 — Lovable node-editor frontend integration

The original Nodra side inspector has been replaced by the supplied Lovable frontend.

## Editor UX
- Large modal overlay opens on node double-click or the node's hover toolbar.
- Three simultaneous columns: upstream execution INPUT, node PARAMETERS, and current node OUTPUT.
- Each node type has its own editor.
- INPUT supports JSON/schema/table data inspection, search, and draggable field tokens.
- Parameter fields support Fixed / Expression mode, insertion at the caret, expression validation, and preview.
- Execute Step is available on the canvas node hover toolbar, node context menu, and inside the modal.
- Node run status is shown on the canvas and in the Output panel.

## Real backend wiring
- FastAPI at `http://localhost:8000` is used by default.
- Set `VITE_API_BASE_URL` in `frontend/.env` to override the API URL.
- Mock browser execution is opt-in only with `VITE_USE_MOCK_API=true`.
- DTO mapping adapts Nodra workflow names, edge handles, and execution `steps` to the frontend's workflow/run model.
- Manual Trigger test data is passed to full-workflow and execute-node endpoints.
- Backend node implementations support the frontend parameter structures for HTTP Request, Set, IF, Switch, and Merge.
- Workflow/node settings are persisted and the development executor honours disabled, retry, continue-on-fail and workflow error policy options.
- A starter workflow is created automatically when the backend has no saved workflows.

## Limitations
This remains a development automation engine, not full n8n parity. It does not yet include n8n's full catalogue, credentials/OAuth, webhook listeners, schedules, durable queues, item-batching semantics, loop nodes, streaming, or production-grade sandboxing. HTTP requests retain development-stage SSRF protections; do not expose this server publicly.
