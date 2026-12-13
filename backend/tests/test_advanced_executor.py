import asyncio
from app.engine.executor import WorkflowExecutor

def node(node_id, node_type, parameters=None):
    return {"id": node_id, "type": node_type, "parameters": parameters or {}, "position": {"x": 0, "y": 0}}

def test_if_executes_only_true_branch():
    workflow = {
        "id": "if-test",
        "nodes": [
            node("trigger", "manual_trigger"),
            node("if", "if", {"value": "{{trigger_data.score}}", "operator": "greater_than", "compare_to": 5}),
            node("yes", "set", {"values": {"branch": "yes"}}),
            node("no", "set", {"values": {"branch": "no"}}),
        ],
        "edges": [
            {"id": "a", "source": "trigger", "target": "if"},
            {"id": "b", "source": "if", "target": "yes", "sourceHandle": "true"},
            {"id": "c", "source": "if", "target": "no", "sourceHandle": "false"},
        ],
    }
    result = asyncio.run(WorkflowExecutor().execute(workflow, {"score": 9}))
    assert result["status"] == "succeeded"
    statuses = {s["node_id"]: s["status"] for s in result["steps"]}
    assert statuses["yes"] == "succeeded"
    assert statuses["no"] == "skipped"

def test_switch_routes_default():
    workflow = {
        "id": "switch-test",
        "nodes": [
            node("trigger", "manual_trigger"),
            node("switch", "switch", {"value": "{{trigger_data.kind}}", "cases": [{"value": "gold"}]}),
            node("gold", "set", {"values": {"tier": "gold"}}),
            node("other", "set", {"values": {"tier": "other"}}),
        ],
        "edges": [
            {"id": "a", "source": "trigger", "target": "switch"},
            {"id": "b", "source": "switch", "target": "gold", "sourceHandle": "case_0"},
            {"id": "c", "source": "switch", "target": "other", "sourceHandle": "default"},
        ],
    }
    result = asyncio.run(WorkflowExecutor().execute(workflow, {"kind": "silver"}))
    statuses = {s["node_id"]: s["status"] for s in result["steps"]}
    assert statuses["gold"] == "skipped"
    assert statuses["other"] == "succeeded"
