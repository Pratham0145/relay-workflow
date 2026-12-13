import asyncio
from app.engine.executor import WorkflowExecutor

def test_manual_trigger_to_set_node():
    workflow = {
        "id": "wf-test",
        "nodes": [
            {"id": "trigger", "type": "manual_trigger", "parameters": {}, "position": {"x": 0, "y": 0}},
            {"id": "set", "type": "set", "parameters": {"values": {"message": "Hello FlowForge"}}, "position": {"x": 1, "y": 0}},
        ],
        "edges": [{"id": "e1", "source": "trigger", "target": "set"}],
    }
    result = asyncio.run(WorkflowExecutor().execute(workflow, {"user": "tester"}))
    assert result["status"] == "succeeded"
    assert result["node_outputs"]["set"]["message"] == "Hello FlowForge"
    assert len(result["steps"]) == 2
