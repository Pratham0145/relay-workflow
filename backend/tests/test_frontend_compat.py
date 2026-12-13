import asyncio

from app.engine.executor import WorkflowExecutor


def run(workflow, trigger_data=None, stop_at_node=None):
    return asyncio.run(WorkflowExecutor().execute(workflow, trigger_data or {}, stop_at_node=stop_at_node))


def test_set_editor_manual_fields_and_nested_expressions():
    workflow = {
        "id": "wf_set_ui",
        "nodes": [
            {"id": "trigger_1", "type": "manual_trigger", "parameters": {}, "settings": {}},
            {"id": "set_1", "type": "set", "parameters": {
                "mode": "manual",
                "fields": [
                    {"id": "f1", "name": "customer.name", "value": "{{trigger_data.customer.name}}", "type": "string"},
                    {"id": "f2", "name": "amount", "value": "2500", "type": "number"},
                ],
                "keep_other_fields": False,
            }, "settings": {}},
        ],
        "edges": [{"id": "e1", "source": "trigger_1", "target": "set_1"}],
    }
    result = run(workflow, {"customer": {"name": "John"}})
    assert result["status"] == "succeeded"
    assert result["node_outputs"]["set_1"] == {"customer": {"name": "John"}, "amount": 2500}


def test_if_editor_grouped_conditions_and_true_branch():
    workflow = {
        "id": "wf_if_ui",
        "nodes": [
            {"id": "trigger_1", "type": "manual_trigger", "parameters": {}, "settings": {}},
            {"id": "if_1", "type": "if", "parameters": {
                "combinator": "and",
                "groups": [{"id": "g1", "combinator": "or", "conditions": [
                    {"id": "c1", "left": "{{trigger_data.amount}}", "operator": "gte", "right": "100"},
                    {"id": "c2", "left": "{{trigger_data.customer.name}}", "operator": "equals", "right": "Nobody"},
                ]}],
            }, "settings": {}},
            {"id": "set_true", "type": "set", "parameters": {"mode": "manual", "fields": [{"id": "f", "name": "passed", "value": "yes", "type": "string"}]}, "settings": {}},
        ],
        "edges": [
            {"id": "e1", "source": "trigger_1", "target": "if_1"},
            {"id": "e2", "source": "if_1", "target": "set_true", "sourceHandle": "true"},
        ],
    }
    result = run(workflow, {"amount": 250, "customer": {"name": "John"}})
    assert result["node_outputs"]["if_1"]["_route"] == "true"
    assert result["node_outputs"]["set_true"]["passed"] == "yes"


def test_switch_editor_uses_rule_id_as_output_handle():
    workflow = {
        "id": "wf_switch_ui",
        "nodes": [
            {"id": "trigger_1", "type": "manual_trigger", "parameters": {}, "settings": {}},
            {"id": "switch_1", "type": "switch", "parameters": {
                "value": "{{trigger_data.status}}",
                "rules": [{"id": "approved_rule", "label": "Approved", "operator": "equals", "value": "approved"}],
                "fallback": "default",
            }, "settings": {}},
            {"id": "set_approved", "type": "set", "parameters": {"mode": "manual", "fields": [{"id": "f", "name": "ok", "value": "true", "type": "boolean"}]}, "settings": {}},
        ],
        "edges": [
            {"id": "e1", "source": "trigger_1", "target": "switch_1"},
            {"id": "e2", "source": "switch_1", "target": "set_approved", "sourceHandle": "approved_rule"},
        ],
    }
    result = run(workflow, {"status": "approved"})
    assert result["node_outputs"]["switch_1"]["_route"] == "approved_rule"
    assert result["node_outputs"]["set_approved"]["ok"] is True


def test_merge_editor_uses_target_handles():
    workflow = {
        "id": "wf_merge_ui",
        "nodes": [
            {"id": "trigger_1", "type": "manual_trigger", "parameters": {}, "settings": {}},
            {"id": "set_1", "type": "set", "parameters": {"mode": "manual", "fields": [{"id": "a", "name": "id", "value": "1", "type": "number"}, {"id": "b", "name": "left", "value": "L", "type": "string"}]}, "settings": {}},
            {"id": "set_2", "type": "set", "parameters": {"mode": "manual", "fields": [{"id": "a", "name": "id", "value": "1", "type": "number"}, {"id": "b", "name": "right", "value": "R", "type": "string"}]}, "settings": {}},
            {"id": "merge_1", "type": "merge", "parameters": {"mode": "combine_by_key", "match_field_1": "id", "match_field_2": "id", "clash": "prefer_input_1"}, "settings": {}},
        ],
        "edges": [
            {"id": "e1", "source": "trigger_1", "target": "set_1"},
            {"id": "e2", "source": "trigger_1", "target": "set_2"},
            {"id": "e3", "source": "set_1", "target": "merge_1", "targetHandle": "input_1"},
            {"id": "e4", "source": "set_2", "target": "merge_1", "targetHandle": "input_2"},
        ],
    }
    result = run(workflow)
    assert result["status"] == "succeeded"
    assert result["node_outputs"]["merge_1"]["data"] == [{"id": 1, "left": "L", "right": "R"}]
