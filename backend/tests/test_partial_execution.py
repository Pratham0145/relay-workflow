import asyncio
from app.engine.executor import WorkflowExecutor

def test_execute_stops_at_selected_node():
    workflow = {
        "id": "wf_partial",
        "name": "Partial execution",
        "nodes": [
            {"id": "trigger", "type": "manual_trigger", "parameters": {}},
            {"id": "set", "type": "set", "parameters": {"values": {"message": "hello"}}},
            {"id": "if", "type": "if", "parameters": {"value": "{{nodes.set.output.message}}", "operator": "equals", "compare_to": "hello"}},
        ],
        "edges": [
            {"id": "e1", "source": "trigger", "target": "set"},
            {"id": "e2", "source": "set", "target": "if"},
        ],
    }
    result = asyncio.run(WorkflowExecutor().execute(
        workflow, {"manual": True}, stop_at_node="set"
    ))
    assert result["status"] == "succeeded"
    assert [step["node_id"] for step in result["steps"]] == ["trigger", "set"]
    assert result["node_outputs"]["set"]["message"] == "hello"
