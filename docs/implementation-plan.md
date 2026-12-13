# Implementation plan

## Phase 1 — Visual workflow authoring
- [x] React Flow canvas
- [x] Starter node palette
- [x] Node configuration inspector
- [x] Workflow JSON contract
- [x] API workflow save/load
- [x] Basic graph validation and cycle detection
- [ ] Automated frontend/backend tests
- [ ] PostgreSQL persistence and workflow versioning

Acceptance: create a workflow in the editor, connect nodes, configure parameters, validate, save, reload and export the same definition.

## Phase 2 — Execution engine
- Define typed node registry and BaseNode contract
- Implement manual trigger, Set and HTTP Request nodes
- Implement topological graph planner
- Add execution and step persistence
- Add input/output inspector and execution logs
- Implement IF branch routing

Acceptance: manually execute a saved workflow and inspect each node's inputs, outputs and status.

## Phase 3 — Triggers and integrations
- Webhook registration and secure dispatch
- Cron scheduler
- PostgreSQL/MySQL nodes
- Credential vault and encryption
- Error workflows and retries

## Phase 4 — Distributed execution
- Redis-backed queue abstraction
- Worker process and heartbeats
- Bounded concurrency and per-workspace limits
- Cancellation, timeout and recovery
- Real-time status via WebSocket or SSE

## Phase 5 — AI and developer ecosystem
- Provider-agnostic LLM node
- Tool/agent node
- Embeddings and retrieval nodes
- Node SDK and plugin discovery
- Community node packaging

## Phase 6 — Production and cloud
- Authentication, workspace RBAC and billing boundaries
- Docker Compose self-hosting
- Cloud deployment manifests
- Metrics, tracing, backups and upgrade strategy
- Security review and documentation
