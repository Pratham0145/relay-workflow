# Architecture and engineering decisions

## Deployment modes
1. Self-hosted: Docker Compose runs frontend, API, PostgreSQL, Redis, and (later) worker/scheduler containers.
2. Cloud: the same container images run behind a managed ingress/load balancer. PostgreSQL and Redis can be managed services. Object storage uses an S3-compatible interface.

The workflow JSON contract is identical in both modes.

## Modular backend boundaries
- `api`: HTTP routes and request/response models
- `workflows`: workflow CRUD, versioning and validation
- `registry`: node metadata and node implementation registration
- `engine`: graph planning, execution context, routing and execution lifecycle
- `triggers`: manual, webhook and cron event adapters
- `queue`: enqueue/dequeue abstraction
- `workers`: background execution process
- `credentials`: secret encryption and credential resolution
- `observability`: structured logs, traces and metrics

## Node contract
Every node declares:
- stable `type` and version
- display metadata and configuration schema
- input/output port definitions
- async `execute(inputs, parameters, context)` method
- optional validation and credential requirements

Node implementations must not directly access the database. They receive scoped services through execution context.

## Execution model
A run is an immutable snapshot of a published workflow version:
1. Create execution row and snapshot version ID.
2. Build adjacency map and validate references.
3. Resolve ready nodes from trigger output.
4. Execute ready nodes with bounded concurrency.
5. Persist node state transitions and output references.
6. Route conditional output handles for IF/Switch.
7. Mark run succeeded, failed, cancelled or waiting.

Use explicit execution states: `queued`, `running`, `waiting`, `succeeded`, `failed`, `cancelled`.
Use explicit step states: `pending`, `running`, `succeeded`, `failed`, `skipped`.
Use idempotency keys for external side effects. Retries must be opt-in per node and safe for the operation being retried.

## Database schema (PostgreSQL target)
- `users(id UUID PK, email UNIQUE, password_hash, created_at)`
- `workspaces(id UUID PK, name, slug UNIQUE, created_at)`
- `workspace_members(id UUID PK, workspace_id FK, user_id FK, role, UNIQUE(workspace_id,user_id))`
- `workflows(id UUID PK, workspace_id FK, name, active, created_by FK, created_at, updated_at)`
- `workflow_versions(id UUID PK, workflow_id FK, version_number, definition JSONB, checksum, created_at, UNIQUE(workflow_id,version_number))`
- `executions(id UUID PK, workflow_id FK, workflow_version_id FK, status, trigger_type, started_at, finished_at, error JSONB)`
- `execution_steps(id UUID PK, execution_id FK, node_id, node_type, status, attempt, input JSONB, output JSONB, error JSONB, started_at, finished_at)`
- `credentials(id UUID PK, workspace_id FK, name, provider, encrypted_payload BYTEA, key_version, created_at, updated_at)`
- `triggers(id UUID PK, workflow_id FK, trigger_type, config JSONB, enabled, created_at)`
- `execution_logs(id BIGINT GENERATED ALWAYS AS IDENTITY PK, execution_id FK, step_id FK NULL, level, message, metadata JSONB, created_at)`

Recommended indexes:
- workflows(workspace_id, updated_at DESC)
- workflow_versions(workflow_id, version_number DESC)
- executions(workflow_id, started_at DESC)
- executions(status, started_at)
- execution_steps(execution_id, node_id)
- execution_logs(execution_id, created_at)

Credentials must use envelope encryption with a KMS-managed master key in cloud and a user-managed secret in self-hosted installs. Never store plaintext secrets in workflow JSON.

## Security and reliability requirements before public launch
- Workspace-level authorization on every object query
- OAuth state/PKCE where relevant
- Secret redaction in logs and execution outputs
- SSRF protection for HTTP nodes (block metadata/private network targets unless explicitly allowed)
- Request and execution timeouts
- Node-level resource limits
- Isolated execution for arbitrary code nodes; do not run untrusted Python in the API process
- Rate limits on webhooks and API
- Audit events for credential and workflow changes
- Database migrations and backups
- Queue durability, retry policy, dead-letter handling and worker heartbeats
