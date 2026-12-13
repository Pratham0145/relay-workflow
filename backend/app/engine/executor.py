from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.nodes.core import build_registry
from app.engine.expressions import resolve_value

class WorkflowExecutionError(Exception):
    pass

def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()

class WorkflowExecutor:
    def __init__(self):
        self.registry = build_registry()

    def _execution_order(self, workflow: dict[str, Any]) -> list[str]:
        nodes = workflow.get("nodes", [])
        edges = workflow.get("edges", [])
        node_ids = [n["id"] for n in nodes]
        if len(node_ids) != len(set(node_ids)):
            raise WorkflowExecutionError("Workflow contains duplicate node IDs.")
        known = set(node_ids)
        adjacency = {node_id: [] for node_id in known}
        indegree = {node_id: 0 for node_id in known}
        for edge in edges:
            source, target = edge.get("source"), edge.get("target")
            if source not in known or target not in known:
                raise WorkflowExecutionError(f"Connection {edge.get('id')} references a missing node.")
            adjacency[source].append(target)
            indegree[target] += 1
        ready = [node_id for node_id in node_ids if indegree[node_id] == 0]
        order = []
        while ready:
            current = ready.pop(0)
            order.append(current)
            for child in adjacency[current]:
                indegree[child] -= 1
                if indegree[child] == 0:
                    ready.append(child)
        if len(order) != len(node_ids):
            raise WorkflowExecutionError("Workflow contains a cycle. Cycles are not supported yet.")
        return order

    async def execute(self, workflow: dict[str, Any],
                      trigger_data: dict[str, Any] | None = None, stop_at_node: str | None = None) -> dict[str, Any]:
        execution_id = str(uuid4())
        started_at = utc_now()
        nodes = {node["id"]: node for node in workflow.get("nodes", [])}
        edges = workflow.get("edges", [])
        order = self._execution_order(workflow)
        if stop_at_node:
            if stop_at_node not in nodes:
                raise WorkflowExecutionError(f"Unknown node: {stop_at_node}")
            parents: dict[str, set[str]] = {node_id: set() for node_id in nodes}
            for edge in edges:
                parents[edge["target"]].add(edge["source"])
            required: set[str] = set()
            stack = [stop_at_node]
            while stack:
                current = stack.pop()
                if current in required:
                    continue
                required.add(current)
                stack.extend(parents[current])
            order = [node_id for node_id in order if node_id in required]
        if not nodes:
            raise WorkflowExecutionError("Cannot execute an empty workflow.")

        triggers = [n for n in nodes.values() if n.get("type") == "manual_trigger"]
        if len(triggers) != 1:
            raise WorkflowExecutionError("Exactly one Manual Trigger node is required.")

        incoming: dict[str, list[dict]] = {node_id: [] for node_id in nodes}
        outgoing: dict[str, list[dict]] = {node_id: [] for node_id in nodes}
        for edge in edges:
            incoming[edge["target"]].append(edge)
            outgoing[edge["source"]].append(edge)

        context: dict[str, Any] = {
            "execution": {"id": execution_id},
            "execution_id": execution_id,
            "workflow": {"id": workflow.get("id"), "name": workflow.get("name")},
            "workflow_id": workflow.get("id"),
            "trigger_data": trigger_data or {},
            "nodes": {},
            "node_outputs": {},
        }
        steps = []
        active_nodes = set()

        try:
            for node_id in order:
                node_def = nodes[node_id]
                node_type = node_def.get("type")

                if (node_def.get("settings") or {}).get("disabled", False):
                    steps.append({
                        "node_id": node_id, "node_type": node_type,
                        "status": "skipped", "started_at": utc_now(),
                        "finished_at": utc_now(), "input": {}, "output": None,
                    })
                    continue

                if node_type == "manual_trigger":
                    is_active = True
                else:
                    parent_edges = incoming[node_id]
                    if not parent_edges:
                        is_active = False
                    else:
                        is_active = any(
                            edge["source"] in active_nodes and
                            self._edge_is_active(edge, context["node_outputs"].get(edge["source"], {}))
                            for edge in parent_edges
                        )

                if not is_active:
                    steps.append({
                        "node_id": node_id, "node_type": node_type,
                        "status": "skipped", "started_at": utc_now(),
                        "finished_at": utc_now(), "input": {}, "output": None,
                    })
                    continue

                node_impl = self.registry.get(node_type)
                inputs = {}
                for edge in incoming[node_id]:
                    source_id = edge["source"]
                    if source_id not in active_nodes or not self._edge_is_active(edge, context["node_outputs"].get(source_id, {})):
                        continue
                    input_key = edge.get("targetHandle") if node_type == "merge" and edge.get("targetHandle") else source_id
                    inputs[input_key] = context["node_outputs"][source_id]

                step = {
                    "node_id": node_id, "node_type": node_type,
                    "status": "running", "started_at": utc_now(), "input": inputs,
                }
                steps.append(step)
                settings = node_def.get("settings") or {}
                attempts = int(settings.get("max_tries", 3)) if settings.get("retry_on_fail") else 1
                attempts = max(1, min(attempts, 10))
                output = None
                last_error = None
                for _attempt in range(attempts):
                    try:
                        output = await node_impl.execute(inputs, node_def.get("parameters", {}), context)
                        if not isinstance(output, dict):
                            raise WorkflowExecutionError(f"Node {node_id} must return a dictionary.")
                        last_error = None
                        break
                    except Exception as exc:
                        last_error = exc

                if last_error is not None:
                    if settings.get("continue_on_fail"):
                        output = {"error": {"message": str(last_error)}}
                        step.update({"status": "succeeded", "output": output, "error": {"message": str(last_error)}, "finished_at": utc_now()})
                    else:
                        step.update({"status": "failed", "error": {"message": str(last_error)}, "finished_at": utc_now()})
                        if (workflow.get("settings") or {}).get("on_error", "stop") == "continue":
                            continue
                        raise last_error
                else:
                    step.update({"status": "succeeded", "output": output, "finished_at": utc_now()})

                context["node_outputs"][node_id] = output
                context["nodes"][node_id] = {"output": output}
                active_nodes.add(node_id)
                if stop_at_node and node_id == stop_at_node:
                    break

            return {
                "id": execution_id, "workflow_id": workflow.get("id"),
                "status": "failed" if any(step.get("status") == "failed" for step in steps) else "succeeded",
                "started_at": started_at, "finished_at": utc_now(), "steps": steps,
                "node_outputs": context["node_outputs"],
            }
        except Exception as exc:
            if steps and steps[-1]["status"] == "running":
                steps[-1].update({"status": "failed", "error": {"message": str(exc)}, "finished_at": utc_now()})
            return {
                "id": execution_id, "workflow_id": workflow.get("id"),
                "status": "failed", "started_at": started_at,
                "finished_at": utc_now(), "steps": steps,
                "error": {"message": str(exc)}, "node_outputs": context["node_outputs"],
            }

    @staticmethod
    def _edge_is_active(edge: dict, source_output: dict) -> bool:
        handle = edge.get("sourceHandle")
        route = source_output.get("_route")
        if handle is None or handle == "":
            return True
        if route is None:
            return True
        return handle == route
