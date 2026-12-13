from pathlib import Path
import json
from typing import Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
STORE = DATA_DIR / "workflows.json"

app = FastAPI(title="Nodra API", version="0.2.4")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class Position(BaseModel):
    x: float = 0
    y: float = 0

class WorkflowNode(BaseModel):
    id: str
    type: str
    position: Position = Field(default_factory=Position)
    parameters: dict[str, Any] = Field(default_factory=dict)
    label: str | None = None
    settings: dict[str, Any] = Field(default_factory=dict)

class WorkflowEdge(BaseModel):
    id: str
    source: str
    target: str
    sourceHandle: str | None = None
    targetHandle: str | None = None

class Workflow(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    id: str
    name: str = "Untitled workflow"
    nodes: list[WorkflowNode] = Field(default_factory=list)
    edges: list[WorkflowEdge] = Field(default_factory=list)
    settings: dict[str, Any] = Field(default_factory=dict)

def read_store() -> dict[str, dict]:
    if not STORE.exists():
        return {}
    try:
        return json.loads(STORE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}

def write_store(data: dict[str, dict]) -> None:
    STORE.write_text(json.dumps(data, indent=2), encoding="utf-8")

def validate_workflow(workflow: Workflow) -> list[str]:
    errors: list[str] = []
    node_ids = [node.id for node in workflow.nodes]
    if len(node_ids) != len(set(node_ids)):
        errors.append("Node IDs must be unique.")

    known = set(node_ids)
    for edge in workflow.edges:
        if edge.source not in known:
            errors.append(f"Edge {edge.id} references missing source node {edge.source}.")
        if edge.target not in known:
            errors.append(f"Edge {edge.id} references missing target node {edge.target}.")
        if edge.source == edge.target:
            errors.append(f"Edge {edge.id} cannot connect a node to itself.")

    allowed = {"manual_trigger", "http_request", "if", "switch", "merge", "set"}
    for node in workflow.nodes:
        if node.type not in allowed:
            errors.append(f"Unsupported node type: {node.type}")

    # Detect cycles. Loops will be introduced later as explicit loop nodes.
    adjacency = {node_id: [] for node_id in known}
    for edge in workflow.edges:
        if edge.source in known and edge.target in known:
            adjacency[edge.source].append(edge.target)

    visiting, visited = set(), set()
    def visit(node_id: str) -> bool:
        if node_id in visiting:
            return True
        if node_id in visited:
            return False
        visiting.add(node_id)
        for child in adjacency[node_id]:
            if visit(child):
                return True
        visiting.remove(node_id)
        visited.add(node_id)
        return False

    if any(visit(node_id) for node_id in known if node_id not in visited):
        errors.append("Cycles are not supported in Phase 1.")

    return errors

@app.get("/health")
def health():
    return {"status": "ok", "service": "nodra-api"}

@app.get("/api/v1/workflows")
def list_workflows():
    return list(read_store().values())

@app.get("/api/v1/workflows/{workflow_id}")
def get_workflow(workflow_id: str):
    workflow = read_store().get(workflow_id)
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return workflow

@app.put("/api/v1/workflows/{workflow_id}")
def save_workflow(workflow_id: str, workflow: Workflow):
    if workflow.id != workflow_id:
        raise HTTPException(status_code=400, detail="Path workflow_id must match body id")
    errors = validate_workflow(workflow)
    if errors:
        raise HTTPException(status_code=422, detail={"errors": errors})
    store = read_store()
    store[workflow_id] = workflow.model_dump(by_alias=True)
    write_store(store)
    return {"saved": True, "workflow": store[workflow_id]}

@app.post("/api/v1/workflows/validate")
def validate_endpoint(workflow: Workflow):
    errors = validate_workflow(workflow)
    return {"valid": not errors, "errors": errors}


# ---- Phase 2.1: synchronous execution API (development mode) ----
from app.engine.executor import WorkflowExecutor

EXECUTIONS_STORE = DATA_DIR / "executions.json"

def read_executions() -> dict[str, dict]:
    if not EXECUTIONS_STORE.exists():
        return {}
    try:
        return json.loads(EXECUTIONS_STORE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}

def write_executions(data: dict[str, dict]) -> None:
    EXECUTIONS_STORE.write_text(json.dumps(data, indent=2), encoding="utf-8")

@app.post("/api/v1/workflows/{workflow_id}/execute")
async def execute_workflow(workflow_id: str, trigger_data: dict[str, Any] | None = None):
    workflow_data = read_store().get(workflow_id)
    if not workflow_data:
        raise HTTPException(status_code=404, detail="Workflow not found")

    workflow = Workflow.model_validate(workflow_data)
    validation_errors = validate_workflow(workflow)
    if validation_errors:
        raise HTTPException(status_code=422, detail={"errors": validation_errors})

    result = await WorkflowExecutor().execute(
        workflow.model_dump(by_alias=True),
        trigger_data or {},
    )
    executions = read_executions()
    executions[result["id"]] = result
    write_executions(executions)
    return result

@app.get("/api/v1/executions/{execution_id}")
def get_execution(execution_id: str):
    execution = read_executions().get(execution_id)
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    return execution

@app.get("/api/v1/nodes")
def list_registered_nodes():
    from app.nodes.core import build_registry
    registry = build_registry()
    return {"nodes": registry.types()}


@app.get("/api/v1/executions")
def list_executions(
    workflow_id: str | None = None,
    status: str | None = None,
    limit: int = 50,
):
    """Return recent executions, optionally filtered by workflow and status."""
    if limit < 1 or limit > 200:
        raise HTTPException(status_code=400, detail="limit must be between 1 and 200")
    allowed_statuses = {"queued", "running", "waiting", "succeeded", "failed", "cancelled"}
    if status and status not in allowed_statuses:
        raise HTTPException(status_code=400, detail="Unsupported execution status")

    items = list(read_executions().values())
    if workflow_id:
        items = [item for item in items if item.get("workflow_id") == workflow_id]
    if status:
        items = [item for item in items if item.get("status") == status]

    items.sort(key=lambda item: item.get("started_at", ""), reverse=True)
    selected = items[:limit]
    return {"items": selected, "count": len(selected)}


@app.post("/api/v1/workflows/{workflow_id}/execute-node/{node_id}")
async def execute_to_node(workflow_id: str, node_id: str, trigger_data: dict[str, Any] | None = None):
    """Execute only the ancestors needed to produce the selected node's output."""
    workflow_data = read_store().get(workflow_id)
    if not workflow_data:
        raise HTTPException(status_code=404, detail="Workflow not found")
    if not any(node.get("id") == node_id for node in workflow_data.get("nodes", [])):
        raise HTTPException(status_code=404, detail="Node not found")
    workflow = Workflow.model_validate(workflow_data)
    errors = validate_workflow(workflow)
    if errors:
        raise HTTPException(status_code=422, detail={"errors": errors})
    result = await WorkflowExecutor().execute(
        workflow.model_dump(by_alias=True),
        trigger_data or {"sample": "Nodra manual node test"},
        stop_at_node=node_id,
    )
    result["target_node_id"] = node_id
    executions = read_executions()
    executions[result["id"]] = result
    write_executions(executions)
    return result
