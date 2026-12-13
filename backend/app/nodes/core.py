from typing import Any
import json
from app.nodes.base import BaseNode
from app.engine.expressions import resolve_value

class ManualTriggerNode(BaseNode):
    node_type = "manual_trigger"

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        return context.get("trigger_data", {})

class SetNode(BaseNode):
    node_type = "set"

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        params = resolve_value(parameters, context)
        values: dict[str, Any] = {}

        if isinstance(params.get("values"), dict):
            values = dict(params["values"])
            values.pop("_input", None)
        elif params.get("mode") == "json":
            raw_json = params.get("json", "{}")
            try:
                parsed = json.loads(raw_json) if isinstance(raw_json, str) else raw_json
            except json.JSONDecodeError as exc:
                raise ValueError(f"Set node JSON is invalid: {exc}") from exc
            if not isinstance(parsed, dict):
                raise ValueError("Set JSON mode must produce an object.")
            values = parsed
        else:
            for field in params.get("fields", []):
                name = str(field.get("name", "")).strip()
                if not name:
                    raise ValueError("A Set field is missing its name.")
                value = field.get("value")
                field_type = field.get("type", "string")
                if field_type == "number":
                    try:
                        value = float(value) if "." in str(value) else int(value)
                    except (TypeError, ValueError):
                        raise ValueError(f'Field "{name}" must be a number.')
                elif field_type == "boolean" and isinstance(value, str):
                    if value.lower() in {"true", "1", "yes"}:
                        value = True
                    elif value.lower() in {"false", "0", "no", ""}:
                        value = False
                    else:
                        raise ValueError(f'Field "{name}" must be true or false.')
                elif field_type == "json" and isinstance(value, str):
                    try:
                        value = json.loads(value)
                    except json.JSONDecodeError as exc:
                        raise ValueError(f'Field "{name}" contains invalid JSON: {exc}') from exc
                cursor = values
                parts = name.replace("[", ".").replace("]", "").split(".")
                for part in parts[:-1]:
                    next_value = cursor.setdefault(part, {})
                    if not isinstance(next_value, dict):
                        raise ValueError(f'Cannot create nested field "{name}".')
                    cursor = next_value
                cursor[parts[-1]] = value

        if params.get("keep_other_fields") and inputs:
            merged: dict[str, Any] = {}
            for incoming in inputs.values():
                if isinstance(incoming, dict):
                    merged.update(incoming)
            merged.update(values)
            return merged
        return values


def build_registry():
    from app.nodes.registry import NodeRegistry
    from app.nodes.advanced import register_advanced_nodes
    registry = NodeRegistry()
    registry.register(ManualTriggerNode())
    registry.register(SetNode())
    register_advanced_nodes(registry)
    return registry
