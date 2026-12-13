from typing import Any
import json
from urllib.parse import urlparse
import ipaddress
import socket
import httpx

from app.nodes.base import BaseNode
from app.engine.expressions import resolve_value

class HTTPRequestNode(BaseNode):
    node_type = "http_request"

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        params = resolve_value(parameters, context)
        url = params.get("url")
        if not isinstance(url, str):
            raise ValueError("HTTP Request requires a URL.")

        parsed = urlparse(url)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("Only valid HTTP and HTTPS URLs are supported.")

        # Basic development guard. Production must add DNS/IP egress controls,
        # redirects validation, allowlists and network-level SSRF protection.
        host = parsed.hostname.lower()
        if host in {"localhost", "localhost.localdomain"}:
            raise ValueError("Requests to localhost are blocked.")
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise ValueError("Requests to private or reserved IP addresses are blocked.")
        except ValueError as exc:
            if "blocked" in str(exc):
                raise

        method = str(params.get("method", "GET")).upper()
        if method not in {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"}:
            raise ValueError("Unsupported HTTP method.")

        timeout = float(params.get("timeout_ms", float(params.get("timeout", 15)) * 1000)) / 1000
        if timeout < 0.1 or timeout > 60:
            raise ValueError("Timeout must be between 100 and 60000 milliseconds.")

        def rows_to_dict(value):
            if isinstance(value, dict):
                return value
            if isinstance(value, list):
                return {
                    str(row.get("key")): row.get("value")
                    for row in value if isinstance(row, dict) and str(row.get("key", "")).strip()
                }
            return {}

        headers = {str(k): str(v) for k, v in rows_to_dict(params.get("headers")).items()}
        query = rows_to_dict(params.get("query"))
        auth_type = params.get("auth_type", "none")
        if auth_type == "bearer" and params.get("auth_token"):
            headers["Authorization"] = f"Bearer {params['auth_token']}"
        elif auth_type == "basic":
            import base64
            raw = f"{params.get('auth_username', '')}:{params.get('auth_password', '')}".encode()
            headers["Authorization"] = "Basic " + base64.b64encode(raw).decode()
        elif auth_type == "header" and params.get("auth_header_name"):
            headers[str(params["auth_header_name"])] = str(params.get("auth_header_value", ""))

        body = params.get("body")
        body_type = params.get("body_type", "json" if body is not None else "none")
        content = None
        json_body = None
        if method not in {"GET", "HEAD"} and body_type == "json" and body not in (None, ""):
            if isinstance(body, str):
                try:
                    json_body = json.loads(body)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"HTTP Request JSON body is invalid: {exc}") from exc
            else:
                json_body = body
        elif method not in {"GET", "HEAD"} and body_type == "text" and body is not None:
            content = str(body)
            headers.setdefault("Content-Type", "text/plain")
        elif method not in {"GET", "HEAD"} and body_type == "form":
            form_values = rows_to_dict(params.get("body_fields"))
            content = str(httpx.QueryParams(form_values)).encode()
            headers.setdefault("Content-Type", "application/x-www-form-urlencoded")

        async with httpx.AsyncClient(timeout=timeout, follow_redirects=False) as client:
            response = await client.request(
                method, url, headers=headers, params=query,
                json=json_body, content=content,
            )

        if params.get("fail_on_http_error", False) and response.status_code >= 400:
            raise ValueError(f"HTTP {response.status_code}: {response.text[:2000]}")

        try:
            if params.get("response_format") == "text":
                response_body = response.text[:100_000]
            elif params.get("response_format") == "json":
                response_body = response.json()
            else:
                try:
                    response_body = response.json()
                except ValueError:
                    response_body = response.text[:100_000]
        except ValueError as exc:
            raise ValueError(f"Could not parse HTTP response: {exc}") from exc

        output = {
            "status_code": response.status_code,
            "status_text": response.reason_phrase,
            "body": response_body,
            "url": str(response.url),
        }
        if params.get("include_headers", True):
            output["headers"] = dict(response.headers)
        return output


def _is_empty(value: Any) -> bool:
    return value is None or value == "" or value == [] or value == {}


def _compare(actual: Any, operator: str, expected: Any = None) -> bool:
    def numeric_pair(left, right):
        try:
            return float(left), float(right)
        except (TypeError, ValueError):
            return left, right
    if operator == "equals":
        return actual == expected or str(actual) == str(expected)
    if operator == "not_equals":
        return not _compare(actual, "equals", expected)
    if operator == "contains":
        return expected in actual
    if operator == "not_contains":
        return not _compare(actual, "contains", expected)
    if operator == "starts_with":
        return str(actual).startswith(str(expected))
    if operator == "ends_with":
        return str(actual).endswith(str(expected))
    if operator in {"gt", "greater_than"}:
        left, right = numeric_pair(actual, expected)
        return left > right
    if operator in {"gte", "greater_or_equal"}:
        left, right = numeric_pair(actual, expected)
        return left >= right
    if operator in {"lt", "less_than"}:
        left, right = numeric_pair(actual, expected)
        return left < right
    if operator in {"lte", "less_or_equal"}:
        left, right = numeric_pair(actual, expected)
        return left <= right
    if operator == "is_empty":
        return _is_empty(actual)
    if operator == "is_not_empty":
        return not _is_empty(actual)
    raise ValueError(f"Unsupported condition operator: {operator}")


class IFNode(BaseNode):
    node_type = "if"

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        params = resolve_value(parameters, context)
        if isinstance(params.get("groups"), list):
            group_results = []
            for group in params["groups"]:
                conditions = group.get("conditions", [])
                results = [
                    _compare(c.get("left"), c.get("operator", "equals"), c.get("right"))
                    for c in conditions
                ]
                group_results.append(all(results) if group.get("combinator", "and") == "and" else any(results))
            result = all(group_results) if params.get("combinator", "and") == "and" else any(group_results)
        else:
            result = _compare(params.get("value"), params.get("operator", "equals"), params.get("compare_to"))
        passthrough = next(iter(inputs.values()), {})
        output = dict(passthrough) if isinstance(passthrough, dict) else {"data": passthrough}
        output["result"] = bool(result)
        output["_route"] = "true" if result else "false"
        return output


class SwitchNode(BaseNode):
    node_type = "switch"

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        params = resolve_value(parameters, context)
        value = params.get("value")
        rules = params.get("rules")
        if isinstance(rules, list):
            route = "default" if params.get("fallback", "default") == "default" else "__none__"
            for index, rule in enumerate(rules):
                if _compare(value, rule.get("operator", "equals"), rule.get("value")):
                    route = rule.get("id", f"case_{index}")
                    break
        else:
            route = "default"
            for index, case in enumerate(params.get("cases", [])):
                if _compare(value, case.get("operator", "equals"), case.get("value")):
                    route = case.get("id", f"case_{index}")
                    break
        passthrough = next(iter(inputs.values()), {})
        output = dict(passthrough) if isinstance(passthrough, dict) else {"data": passthrough}
        output["value_checked"] = value
        output["_route"] = route
        return output


class MergeNode(BaseNode):
    node_type = "merge"

    @staticmethod
    def _path(value: Any, path: str) -> Any:
        current = value
        for part in path.split(".") if path else []:
            if isinstance(current, dict):
                current = current.get(part)
            elif isinstance(current, list) and part.isdigit() and int(part) < len(current):
                current = current[int(part)]
            else:
                return None
        return current

    async def execute(self, inputs: dict[str, Any], parameters: dict[str, Any],
                      context: dict[str, Any]) -> dict[str, Any]:
        params = parameters
        ordered = list(inputs.values())
        first = inputs.get("input_1", ordered[0] if ordered else None)
        second = inputs.get("input_2", ordered[1] if len(ordered) > 1 else None)

        def items(value):
            return value if isinstance(value, list) else ([] if value is None else [value])

        def join(left, right):
            if isinstance(left, dict) and isinstance(right, dict):
                if params.get("clash", "prefer_input_1") == "prefer_input_2":
                    return {**left, **right}
                return {**right, **left}
            return left if params.get("clash", "prefer_input_1") == "prefer_input_1" else right

        mode = params.get("mode", "append")
        if mode == "append":
            return {"data": items(first) + items(second)}
        if mode in {"combine", "combine_by_position"}:
            if mode == "combine":
                return {"data": inputs}
            a, b = items(first), items(second)
            return {"data": [join(a[i] if i < len(a) else None, b[i] if i < len(b) else None) for i in range(max(len(a), len(b)))]}
        if mode == "combine_by_key":
            right_items = items(second)
            result = []
            for left_item in items(first):
                left_key = self._path(left_item, params.get("match_field_1", "id"))
                for right_item in right_items:
                    right_key = self._path(right_item, params.get("match_field_2", "id"))
                    if left_key == right_key:
                        result.append(join(left_item, right_item))
            return {"data": result}
        if mode in {"choose_input", "first"}:
            chosen = params.get("choose", "input_1") if mode == "choose_input" else "input_1"
            value = inputs.get(chosen)
            if value is None:
                raise ValueError(f"Merge could not find {chosen}. Connect it or choose the other input.")
            return value if isinstance(value, dict) else {"data": value}
        raise ValueError(f"Unsupported Merge mode: {mode}")



def register_advanced_nodes(registry):
    registry.register(HTTPRequestNode())
    registry.register(IFNode())
    registry.register(SwitchNode())
    registry.register(MergeNode())
