import { buildExpressionContext } from "@/lib/execution-context";
import { resolveTemplate } from "@/lib/expressions";
import { ancestorsOf, descendantsOf, hasCycle, parentsOf, topologicalOrder } from "@/lib/graph";
import { getDefinition } from "@/nodes/definitions";
import type {
  JsonValue,
  NodeRun,
  ValidationIssue,
  ValidationResult,
  Workflow,
  WorkflowNode,
} from "@/types/workflow";

import { EXECUTORS, NodeExecutionError } from "./executors";

/** MOCK ENGINE: runs a workflow graph locally. Not used when a backend is configured. */

export type Runs = Record<string, NodeRun>;

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function skipped(node: WorkflowNode): NodeRun {
  return {
    node_id: node.id,
    node_name: node.name,
    status: "skipped",
    started_at: new Date().toISOString(),
    duration_ms: 0,
    input: {},
    output: null,
    branch: null,
    error: null,
  };
}

async function runNode(node: WorkflowNode, workflow: Workflow, runs: Runs): Promise<NodeRun> {
  const incoming = workflow.edges.filter((edge) => edge.target === node.id);
  const input: Record<string, JsonValue> = {};
  const byHandle: Record<string, JsonValue> = {};
  let primary: JsonValue | null = null;

  for (const edge of incoming) {
    const source = runs[edge.source];
    if (!source || source.status !== "success" || source.output === null) continue;
    if (source.branch !== null && source.branch !== (edge.source_handle ?? "main")) continue;
    input[edge.source] = source.output;
    byHandle[edge.target_handle ?? "main"] ??= source.output;
    primary ??= source.output;
  }

  if (node.settings.disabled) return skipped(node);
  if (incoming.length > 0 && Object.keys(input).length === 0) return skipped(node);

  const context = buildExpressionContext(workflow.nodes, runs);
  const resolve = (template: string): JsonValue => {
    const result = resolveTemplate(template, context);
    if (!result.ok) throw new NodeExecutionError(result.error, `While resolving: ${template}`);
    return result.value;
  };

  const startedAt = new Date().toISOString();
  const start = now();
  const attempts = node.settings.retry_on_fail ? Math.max(1, Math.round(node.settings.max_tries)) : 1;
  let failure: NodeExecutionError = new NodeExecutionError("Node failed");

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await EXECUTORS[node.type]({ parameters: node.parameters, primary, byHandle, resolve });
      return {
        node_id: node.id,
        node_name: node.name,
        status: "success",
        started_at: startedAt,
        duration_ms: now() - start,
        input,
        output: result.output,
        branch: result.branch,
        error: null,
      };
    } catch (error) {
      failure =
        error instanceof NodeExecutionError
          ? error
          : new NodeExecutionError(error instanceof Error ? error.message : "Unexpected error");
    }
  }

  const message = attempts > 1 ? `${failure.message} (after ${attempts} tries)` : failure.message;
  if (node.settings.continue_on_fail) {
    return {
      node_id: node.id,
      node_name: node.name,
      status: "success",
      started_at: startedAt,
      duration_ms: now() - start,
      input,
      output: { error: message },
      branch: null,
      error: null,
    };
  }
  return {
    node_id: node.id,
    node_name: node.name,
    status: "error",
    started_at: startedAt,
    duration_ms: now() - start,
    input,
    output: null,
    branch: null,
    error: { message, details: failure.details },
  };
}

function ordered(workflow: Workflow, ids: string[]): WorkflowNode[] {
  const wanted = new Set(ids);
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  return topologicalOrder(
    workflow.nodes.map((node) => node.id),
    workflow.edges,
  ).flatMap((id) => {
    const node = byId.get(id);
    return node && wanted.has(id) ? [node] : [];
  });
}

/** Runs every node reachable from a trigger. */
export async function runWorkflow(workflow: Workflow): Promise<Runs> {
  const triggers = workflow.nodes.filter((node) => getDefinition(node.type).isTrigger).map((node) => node.id);
  const reachable = [...triggers, ...descendantsOf(triggers, workflow.edges)];
  const runs: Runs = {};
  let failed = false;
  for (const node of ordered(workflow, reachable)) {
    const run = failed && workflow.settings.on_error === "stop" ? skipped(node) : await runNode(node, workflow, runs);
    runs[node.id] = run;
    if (run.status === "error") failed = true;
  }
  return runs;
}

/**
 * Runs one node. Upstream nodes are executed only when their previous result
 * is missing, failed, or out of date (`isFresh` returns false).
 */
export async function runSingleNode(
  workflow: Workflow,
  nodeId: string,
  previous: Runs,
  isFresh: (node: WorkflowNode) => boolean,
): Promise<{ runs: Runs; executed: string[] }> {
  const needed = [...ancestorsOf(nodeId, workflow.edges), nodeId];
  const runs: Runs = { ...previous };
  const executed: string[] = [];
  for (const node of ordered(workflow, needed)) {
    const existing = previous[node.id];
    const parentRerun = parentsOf(node.id, workflow.edges).some((parent) => executed.includes(parent));
    const reusable =
      node.id !== nodeId && existing !== undefined && existing.status === "success" && isFresh(node) && !parentRerun;
    if (reusable) continue;
    runs[node.id] = await runNode(node, workflow, runs);
    executed.push(node.id);
  }
  return { runs: Object.fromEntries(needed.flatMap((id) => (runs[id] ? [[id, runs[id]]] : []))), executed };
}

export function validateWorkflowGraph(workflow: Workflow): ValidationResult {
  const issues: ValidationIssue[] = [];
  const ids = workflow.nodes.map((node) => node.id);
  if (!workflow.nodes.some((node) => getDefinition(node.type).isTrigger)) {
    issues.push({ node_id: null, field: null, severity: "error", message: "The workflow has no trigger node" });
  }
  if (hasCycle(ids, workflow.edges)) {
    issues.push({ node_id: null, field: null, severity: "error", message: "The workflow contains a loop" });
  }
  for (const node of workflow.nodes) {
    const definition = getDefinition(node.type);
    for (const issue of definition.validate(node.parameters)) {
      issues.push({ node_id: node.id, field: issue.field, severity: "error", message: `${node.name}: ${issue.message}` });
    }
    if (!definition.isTrigger && !workflow.edges.some((edge) => edge.target === node.id)) {
      issues.push({ node_id: node.id, field: null, severity: "warning", message: `${node.name} has no incoming connection and will not run` });
    }
  }
  return { valid: !issues.some((issue) => issue.severity === "error"), issues };
}
