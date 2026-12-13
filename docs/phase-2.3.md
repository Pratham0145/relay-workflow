# Nodra Phase 2.3 — Execution history and debugging

## Included
- `GET /api/v1/executions?limit=50&status=succeeded&workflow_id=...`
- Execution history screen in the frontend
- Status filtering (all, succeeded, failed)
- Execution detail lookup
- Per-node status, input, output and error inspection
- Execution timestamps
- Updated API product title/version
- Complete project includes previous editor and execution features

## Windows CMD setup

Backend:
```cmd
cd /d E:\Nodra\nodra-phase2.3\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend, in another CMD:
```cmd
cd /d E:\Nodra\nodra-phase2.3\frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Test
1. Open the editor.
2. Create or load Manual Trigger -> Set.
3. Click Execute.
4. Click Executions in the top bar.
5. Select the new run.
6. Expand node steps to inspect input/output.

## API
- `GET /api/v1/executions?limit=100`
- `GET /api/v1/executions?status=failed`
- `GET /api/v1/executions?workflow_id=YOUR_WORKFLOW_ID`
- `GET /api/v1/executions/EXECUTION_ID`

## Limitations
Execution storage remains local JSON and synchronous. This phase adds history and debugging, not a production queue. Authentication, tenant isolation, PostgreSQL persistence, durable job delivery, and deployment hardening remain future work.
