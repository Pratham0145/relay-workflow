# Phase 2.1 — First workflow execution

## Added
- `BaseNode` execution contract
- Node registry
- Manual Trigger and Set nodes
- Topological graph ordering
- Cycle and missing-node checks in the executor
- Execution IDs, per-node states, inputs and outputs
- `POST /api/v1/workflows/{workflow_id}/execute`
- `GET /api/v1/executions/{execution_id}`
- `GET /api/v1/nodes`
- Execute button and execution result inspector in the frontend
- A basic engine test

## Run
Restart the backend after replacing the project files:
```cmd
cd /d E:\Nodra\nodra-phase2\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

Restart frontend:
```cmd
cd /d E:\Nodra\nodra-phase2\frontend
npm run dev
```

Build this graph:
Manual Trigger -> Set

Select the Set node and set Parameters JSON to:
```json
{
  "values": {
    "message": "Hello Nodra",
    "status": "working"
  }
}
```
Click Save, then Execute. The inspector displays each node's status and output.

## API test
```bash
curl -X POST http://localhost:8000/api/v1/workflows/WORKFLOW_ID/execute \
  -H "Content-Type: application/json" \
  -d '{"source":"api-test"}'
```

## Current limitations
This is synchronous development execution. It does not yet use a queue, worker pool, database transactions, authentication, or sandboxing. Only Manual Trigger and Set are executable. The editor still offers HTTP Request and IF nodes, but they are not registered for execution yet; add them in the next increment. Do not expose this development API publicly.
