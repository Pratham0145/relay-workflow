# Lovable frontend integration review

## UX implemented
- Full-size modal node editor with three simultaneous columns: Input, Parameters, Output.
- Node-specific parameter editors for Manual Trigger, HTTP Request, Set, IF, Switch and Merge.
- Drag-and-drop data fields into expression-aware controls using a custom MIME payload.
- Fixed / Expression mode, expression validation and live preview.
- Node hover toolbar and right-click menu with Execute Step.
- Canvas node status, branch handles and execution history.

## Backend compatibility fixes
- Frontend defaults to the local FastAPI API; browser mock is opt-in.
- DTO mapper sends node labels and camel-case edge handles expected by FastAPI.
- Execution mapper consumes the backend's `steps` array and maps `_route` to the UI branch indicator.
- Manual Trigger test JSON is sent as the execution request body.
- Backend accepts the frontend's node-specific parameter formats.
- IF conditions support AND/OR groups and the UI's operator vocabulary.
- Switch cases use the same case IDs as canvas output handles.
- Merge receives data by its input handles and supports the frontend's merge modes.
- Node disabled, retry, continue-on-fail and workflow stop/continue settings are persisted/handled in the development executor.
- If the backend has no saved workflow, the frontend creates a starter workflow using the existing PUT upsert endpoint.

## Known limitations
- This is still the synchronous development executor with JSON-file persistence, not production n8n parity.
- No credential vault, OAuth credential lifecycle, durable queue, webhook trigger service, loops, streaming execution, item-batching semantics, or full n8n node catalogue.
- The HTTP node retains the documented development-stage SSRF guard and must not be exposed publicly without network-level egress controls.
