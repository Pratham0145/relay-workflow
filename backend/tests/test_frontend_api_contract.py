from fastapi.testclient import TestClient

from app import main


def test_frontend_workflow_payload_round_trips_and_executes(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "STORE", tmp_path / "workflows.json")
    monkeypatch.setattr(main, "EXECUTIONS_STORE", tmp_path / "executions.json")
    client = TestClient(main.app)

    workflow = {
        "id": "wf_frontend_contract",
        "name": "Lovable editor workflow",
        "settings": {"on_error": "stop"},
        "nodes": [
            {
                "id": "manual_trigger_1",
                "type": "manual_trigger",
                "label": "Manual Trigger",
                "position": {"x": 0, "y": 0},
                "parameters": {"test_data": "{\"customer\":{\"name\":\"Mira\"}}"},
                "settings": {"disabled": False, "retry_on_fail": False, "continue_on_fail": False},
            },
            {
                "id": "set_1",
                "type": "set",
                "label": "Edit Fields",
                "position": {"x": 300, "y": 0},
                "parameters": {
                    "mode": "manual",
                    "fields": [{"id": "field1", "name": "greeting", "value": "Hello {{trigger_data.customer.name}}", "type": "string"}],
                    "keep_other_fields": False,
                },
                "settings": {"disabled": False},
            },
        ],
        "edges": [
            {"id": "edge1", "source": "manual_trigger_1", "target": "set_1", "sourceHandle": "main", "targetHandle": "main"}
        ],
    }

    saved = client.put("/api/v1/workflows/wf_frontend_contract", json=workflow)
    assert saved.status_code == 200
    assert saved.json()["workflow"]["nodes"][1]["label"] == "Edit Fields"
    assert saved.json()["workflow"]["edges"][0]["sourceHandle"] == "main"

    executed = client.post("/api/v1/workflows/wf_frontend_contract/execute", json={"customer": {"name": "Mira"}})
    assert executed.status_code == 200
    body = executed.json()
    assert body["status"] == "succeeded"
    assert body["steps"][-1]["output"]["greeting"] == "Hello Mira"

    node_run = client.post(
        "/api/v1/workflows/wf_frontend_contract/execute-node/set_1",
        json={"customer": {"name": "Mira"}},
    )
    assert node_run.status_code == 200
    assert node_run.json()["target_node_id"] == "set_1"
    assert node_run.json()["steps"][-1]["output"]["greeting"] == "Hello Mira"
