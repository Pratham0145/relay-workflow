import { getDefinition, isNodeType } from "@/nodes/definitions";
import {
  DEFAULT_NODE_SETTINGS,
  DEFAULT_WORKFLOW_SETTINGS,
  type Execution,
  type ExecutionStatus,
  type ExecutionSummary,
  type JsonObject,
  type JsonValue,
  type NodeRun,
  type RunStatus,
  type ValidationIssue,
  type ValidationResult,
  type Workflow,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowSummary,
} from "@/types/workflow";

/**
 * Backend DTO <-> UI model. This is the one file to adjust if a FastAPI
 * response uses different field names: every reader accepts the UI name first
 * and a few common alternatives after it.
 */

type Dto = Record<string, unknown>;

function isDto(value: unknown): value is Dto {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pick(dto: Dto, ...keys: string[]): unknown {
  for (const key of keys) {
    const value = dto[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function str(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return fallback;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function list(value: unknown): Dto[] {
  if (Array.isArray(value)) return value.filter(isDto);
  if (isDto(value)) {
    return Object.entries(value).flatMap(([key, item]) =>
      isDto(item) ? [{ node_id: key, id: key, ...item }] : [],
    );
  }
  return [];
}

function unwrapList(value: unknown, ...keys: string[]): Dto[] {
  if (Array.isArray(value)) return value.filter(isDto);
  if (isDto(value)) return list(pick(value, ...keys, "items", "data", "results"));
  return [];
}

function runStatus(value: unknown): RunStatus {
  const status = str(value).toLowerCase();
  if (["success", "succeeded", "completed", "ok", "done"].includes(status)) return "success";
  if (["error", "failed", "failure"].includes(status)) return "error";
  if (["running", "pending", "in_progress"].includes(status)) return "running";
  return "skipped";
}

function executionStatus(value: unknown): ExecutionStatus {
  return runStatus(value) === "success" ? "success" : "error";
}

export function toWorkflowSummary(dto: Dto): WorkflowSummary {
  return {
    id: str(pick(dto, "id", "workflow_id")),
    name: str(pick(dto, "name", "title"), "Untitled workflow"),
    updated_at: str(pick(dto, "updated_at", "updatedAt", "created_at")),
  };
}

export function toWorkflowSummaries(value: unknown): WorkflowSummary[] {
  return unwrapList(value, "workflows").map(toWorkflowSummary);
}


function normalizeNodeParameters(type: string, raw: Dto): JsonObject {
  const p: Dto = { ...raw };
  if (type === "set" && !("mode" in p) && isDto(p["values"])) {
    const values = p["values"] as Dto;
    p["mode"] = "manual";
    p["fields"] = Object.entries(values).filter(([key]) => key !== "_input").map(([name, value], index) => ({
      id: `legacy_${index}`, name, value: typeof value === "string" ? value : JSON.stringify(value), type: typeof value === "number" ? "number" : typeof value === "boolean" ? "boolean" : value !== null && typeof value === "object" ? "json" : "string",
    }));
    p["keep_other_fields"] = false;
  }
  if (type === "if" && !("groups" in p) && "value" in p) {
    p["combinator"] = "and";
    p["groups"] = [{ id: "legacy_group", combinator: "and", conditions: [{
      id: "legacy_condition", left: String(p["value"] ?? ""), operator: p["operator"] === "greater_than" ? "gt" : p["operator"] === "greater_or_equal" ? "gte" : p["operator"] === "less_than" ? "lt" : p["operator"] === "less_or_equal" ? "lte" : String(p["operator"] ?? "equals"),
      right: String(p["compare_to"] ?? ""),
    }] }];
  }
  if (type === "switch" && !("rules" in p) && Array.isArray(p["cases"])) {
    p["rules"] = (p["cases"] as unknown[]).map((item, index) => {
      const entry = isDto(item) ? item : {};
      return { id: String(entry["id"] ?? `case_${index}`), label: String(entry["label"] ?? ""), operator: String(entry["operator"] ?? "equals"), value: String(entry["value"] ?? "") };
    });
    p["fallback"] = "default";
  }
  if (type === "http_request") {
    for (const key of ["query", "headers"] as const) {
      if (isDto(p[key])) {
        p[key] = Object.entries(p[key] as Dto).map(([name, value], index) => ({ id: `legacy_${key}_${index}`, key: name, value: String(value) }));
      }
    }
    if (typeof p["timeout"] === "number" && !("timeout_ms" in p)) p["timeout_ms"] = p["timeout"] * 1000;
    if (p["body"] !== undefined && p["body"] !== null && p["body"] !== "" && !("body_type" in p)) {
      if (typeof p["body"] !== "string") p["body"] = JSON.stringify(p["body"]);
      p["body_type"] = "json";
    }
  }
  if (type === "merge" && p["mode"] === "combine") p["mode"] = "combine_by_position";
  if (type === "merge" && p["mode"] === "first") { p["mode"] = "choose_input"; p["choose"] = "input_1"; }
  return p as JsonObject;
}

function toNode(dto: Dto): WorkflowNode | null {
  const type = pick(dto, "type", "node_type");
  if (!isNodeType(type)) return null;
  const position = pick(dto, "position");
  const settings = pick(dto, "settings");
  const parameters = pick(dto, "parameters", "config", "params");
  return {
    id: str(pick(dto, "id", "node_id")),
    type,
    name: str(pick(dto, "name", "label"), getDefinition(type).label),
    position: isDto(position) ? { x: num(position["x"]), y: num(position["y"]) } : { x: 0, y: 0 },
    parameters: { ...getDefinition(type).defaults(), ...normalizeNodeParameters(type, isDto(parameters) ? parameters : {}) },
    settings: { ...DEFAULT_NODE_SETTINGS, ...(isDto(settings) ? settings : {}) },
  };
}

function toEdge(dto: Dto, index: number): WorkflowEdge {
  const source = str(pick(dto, "source", "from"));
  const target = str(pick(dto, "target", "to"));
  const sourceHandle = pick(dto, "source_handle", "sourceHandle");
  const targetHandle = pick(dto, "target_handle", "targetHandle");
  return {
    id: str(pick(dto, "id"), `edge_${source}_${target}_${index}`),
    source,
    target,
    source_handle: typeof sourceHandle === "string" ? sourceHandle : null,
    target_handle: typeof targetHandle === "string" ? targetHandle : null,
  };
}

export function toWorkflow(value: unknown): Workflow {
  const dto = isDto(value) ? value : {};
  const definition = pick(dto, "definition", "graph");
  const graph = isDto(definition) ? definition : dto;
  const settings = pick(dto, "settings");
  return {
    id: str(pick(dto, "id", "workflow_id")),
    name: str(pick(dto, "name", "title"), "Untitled workflow"),
    nodes: list(pick(graph, "nodes")).flatMap((node) => toNode(node) ?? []),
    edges: list(pick(graph, "edges", "connections")).map(toEdge),
    settings: { ...DEFAULT_WORKFLOW_SETTINGS, ...(isDto(settings) ? settings : {}) },
    updated_at: str(pick(dto, "updated_at", "updatedAt")),
  };
}

/** UI model -> request body for PUT /workflows/{id} and POST /workflows/validate. */
export function fromWorkflow(workflow: Workflow): Dto {
  return {
    id: workflow.id,
    name: workflow.name,
    nodes: workflow.nodes.map((node) => ({
      id: node.id,
      type: node.type,
      label: node.name,
      position: node.position,
      parameters: node.parameters,
      settings: node.settings,
    })),
    edges: workflow.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.source_handle,
      targetHandle: edge.target_handle,
    })),
    settings: workflow.settings,
  };
}

function toNodeRun(dto: Dto): NodeRun {
  const error = pick(dto, "error");
  const input = pick(dto, "input", "inputs");
  const output = pick(dto, "output", "result", "data");
  return {
    node_id: str(pick(dto, "node_id", "id")),
    node_name: str(pick(dto, "node_name", "name"), str(pick(dto, "node_id", "id"))),
    status: runStatus(pick(dto, "status")),
    started_at: str(pick(dto, "started_at", "startedAt")),
    duration_ms: num(pick(dto, "duration_ms", "duration")),
    input: isDto(input) ? (input as Record<string, JsonValue>) : {},
    output: output === undefined ? null : (output as JsonValue),
    branch: typeof dto["branch"] === "string" ? dto["branch"] : null,
    error:
      error === undefined
        ? null
        : isDto(error)
          ? {
              message: str(pick(error, "message", "detail"), "Node failed"),
              details: pick(error, "details", "traceback") === undefined ? null : str(pick(error, "details", "traceback")),
            }
          : { message: str(error, "Node failed"), details: null },
  };
}

export function toExecutionSummary(dto: Dto): ExecutionSummary {
  const mode = str(pick(dto, "mode"));
  const started = str(pick(dto, "started_at", "startedAt", "created_at"));
  const finished = str(pick(dto, "finished_at", "finishedAt"));
  const measured = started && finished ? Math.max(0, Date.parse(finished) - Date.parse(started)) : 0;
  return {
    id: str(pick(dto, "id", "execution_id")),
    workflow_id: str(pick(dto, "workflow_id")),
    workflow_name: str(pick(dto, "workflow_name"), str(pick(dto, "workflow_id"))),
    mode: mode === "node" || pick(dto, "target_node_id", "node_id") !== undefined ? "node" : "workflow",
    status: executionStatus(pick(dto, "status")),
    started_at: started,
    duration_ms: num(pick(dto, "duration_ms", "duration"), measured),
  };
}

export function toExecutionSummaries(value: unknown): ExecutionSummary[] {
  return unwrapList(value, "executions").map(toExecutionSummary);
}

export function toExecution(value: unknown): Execution {
  const dto = isDto(value) ? value : {};
  const rawRuns = pick(dto, "node_runs", "node_results", "nodes", "results", "steps");
  const runs = list(rawRuns).map((step) => {
    const mapped = toNodeRun(step);
    const output = isDto(step["output"]) ? { ...(step["output"] as Dto) } : step["output"];
    const route = isDto(step["output"]) && typeof step["output"]["_route"] === "string" ? String(step["output"]["_route"]) : null;
    if (isDto(output)) delete output["_route"];
    const started = str(pick(step, "started_at", "startedAt"));
    const finished = str(pick(step, "finished_at", "finishedAt"));
    const duration = started && finished ? Math.max(0, Date.parse(finished) - Date.parse(started)) : mapped.duration_ms;
    return {
      ...mapped,
      node_name: str(pick(step, "node_name", "name"), str(pick(step, "node_type"), mapped.node_id)),
      output: (output === undefined ? null : output) as JsonValue | null,
      branch: route ?? mapped.branch,
      duration_ms: duration,
    };
  });
  const target = pick(dto, "target_node_id", "node_id");
  return {
    ...toExecutionSummary(dto),
    target_node_id: typeof target === "string" ? target : null,
    finished_at: str(pick(dto, "finished_at", "finishedAt")),
    node_runs: Object.fromEntries(runs.map((run) => [run.node_id, run])),
  };
}

export function toValidationResult(value: unknown): ValidationResult {
  const dto = isDto(value) ? value : {};
  const issues: ValidationIssue[] = list(pick(dto, "issues", "errors")).map((issue) => ({
    node_id: typeof issue["node_id"] === "string" ? issue["node_id"] : null,
    field: typeof issue["field"] === "string" ? issue["field"] : null,
    message: str(pick(issue, "message", "detail", "msg"), "Invalid"),
    severity: issue["severity"] === "warning" ? "warning" : "error",
  }));
  const valid = pick(dto, "valid", "is_valid");
  return { valid: typeof valid === "boolean" ? valid : !issues.some((i) => i.severity === "error"), issues };
}
