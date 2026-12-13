import re
from typing import Any

EXPRESSION_PATTERN = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")

def resolve_path(expression: str, context: dict[str, Any]) -> Any:
    """Resolve safe dotted paths; deliberately does not evaluate Python."""
    parts = expression.strip().split(".")
    if not parts or parts[0] not in context:
        raise ValueError(f"Unknown expression root: {parts[0] if parts else expression}")

    value: Any = context
    for part in parts:
        if isinstance(value, dict) and part in value:
            value = value[part]
        elif isinstance(value, list) and part.isdigit() and int(part) < len(value):
            value = value[int(part)]
        else:
            raise ValueError(f"Cannot resolve expression: {expression}")
    return value

def resolve_value(value: Any, context: dict[str, Any]) -> Any:
    if isinstance(value, dict):
        return {k: resolve_value(v, context) for k, v in value.items()}
    if isinstance(value, list):
        return [resolve_value(v, context) for v in value]
    if isinstance(value, str):
        match = EXPRESSION_PATTERN.fullmatch(value)
        if match:
            return resolve_path(match.group(1), context)

        def replace(match_obj):
            resolved = resolve_path(match_obj.group(1), context)
            return str(resolved)
        return EXPRESSION_PATTERN.sub(replace, value)
    return value
