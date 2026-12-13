import type { NodraApi } from "@/services/api/types";
import { ApiError } from "@/services/api/types";
import type { Execution, NodeRun, Workflow, WorkflowNode } from "@/types/workflow";

import { runSingleNode, runWorkflow, validateWorkflowGraph, type Runs } from "./engine";
import { createSeedWorkflows } from "./seed";

/**
 * MOCK BACKEND. Implements NodraApi in the browser so the editor works before
 * it is pointed at FastAPI. Workflows and executions are kept in localStorage
 * under one key; nothing here is used when VITE_API_BASE_URL is set.
 */

const STORAGE_KEY = "nodra.mock.v1";
const MAX_EXECUTIONS = 50;

type MockState = { workflows: Workflow[]; executions: Execution[] };

let state: MockState | null = null;
/** Latest run per node and the configuration it ran with, per workflow. */
const latestRuns = new Map<string, { runs: Runs; fingerprints: Record<string, string> }>();
let counter = 0;

function load(): MockState {
  if (state) return state;
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockState>;
      if (Array.isArray(parsed.workflows) && parsed.workflows.length > 0) {
        state = { workflows: parsed.workflows, executions: Array.isArray(parsed.executions) ? parsed.executions : [] };
        return state;
      }
    }
  } catch {
    // corrupted storage: fall back to the seed
  }
  state = { workflows: createSeedWorkflows(), executions: [] };
  return state;
}

function persist(): void {
  if (!state || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: keep working in memory
  }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function findWorkflow(workflowId: string): Workflow {
  const workflow = load().workflows.find((item) => item.id === workflowId);
  if (!workflow) throw new ApiError(`Workflow "${workflowId}" not found`, 404);
  return workflow;
}

function fingerprint(node: WorkflowNode): string {
  return JSON.stringify([node.type, node.parameters, node.settings]);
}

function record(
  workflow: Workflow,
  mode: Execution["mode"],
  target: string | null,
  runs: Record<string, NodeRun>,
  startedAt: Date,
): Execution {
  const finishedAt = new Date();
  counter += 1;
  const execution: Execution = {
    id: `exec_${finishedAt.getTime().toString(36)}_${counter}`,
    workflow_id: workflow.id,
    workflow_name: workflow.name,
    mode,
    target_node_id: target,
    status: Object.values(runs).some((run) => run.status === "error") ? "error" : "success",
    started_at: startedAt.toISOString(),
    finished_at: finishedAt.toISOString(),
    duration_ms: finishedAt.getTime() - startedAt.getTime(),
    node_runs: runs,
  };
  const store = load();
  store.executions = [execution, ...store.executions].slice(0, MAX_EXECUTIONS);
  persist();
  return clone(execution);
}

export const mockApi: NodraApi = {
  async health() {
    return { status: "mock" };
  },

  async listWorkflows() {
    return load().workflows.map(({ id, name, updated_at }) => ({ id, name, updated_at }));
  },

  async getWorkflow(workflowId) {
    return clone(findWorkflow(workflowId));
  },

  async saveWorkflow(workflow) {
    const store = load();
    const saved: Workflow = { ...clone(workflow), updated_at: new Date().toISOString() };
    const index = store.workflows.findIndex((item) => item.id === workflow.id);
    if (index === -1) throw new ApiError(`Workflow "${workflow.id}" not found`, 404);
    store.workflows[index] = saved;
    persist();
    return clone(saved);
  },

  async validateWorkflow(workflow) {
    return validateWorkflowGraph(workflow);
  },

  async executeWorkflow(workflowId, triggerData = {}) {
    const workflow = findWorkflow(workflowId);
    const startedAt = new Date();
    const runs = await runWorkflow(workflow);
    latestRuns.set(workflowId, {
      runs,
      fingerprints: Object.fromEntries(workflow.nodes.map((node) => [node.id, fingerprint(node)])),
    });
    return record(workflow, "workflow", null, runs, startedAt);
  },

  async executeNode(workflowId, nodeId, triggerData = {}) {
    const workflow = findWorkflow(workflowId);
    if (!workflow.nodes.some((node) => node.id === nodeId)) {
      throw new ApiError(`Node "${nodeId}" not found in workflow "${workflowId}"`, 404);
    }
    const startedAt = new Date();
    const previous = latestRuns.get(workflowId) ?? { runs: {}, fingerprints: {} };
    const { runs, executed } = await runSingleNode(
      workflow,
      nodeId,
      previous.runs,
      (node) => previous.fingerprints[node.id] === fingerprint(node),
    );
    const fingerprints = { ...previous.fingerprints };
    for (const node of workflow.nodes) if (executed.includes(node.id)) fingerprints[node.id] = fingerprint(node);
    latestRuns.set(workflowId, { runs: { ...previous.runs, ...runs }, fingerprints });
    return record(workflow, "node", nodeId, runs, startedAt);
  },

  async listExecutions() {
    return load().executions.map(({ id, workflow_id, workflow_name, mode, status, started_at, duration_ms }) => ({
      id,
      workflow_id,
      workflow_name,
      mode,
      status,
      started_at,
      duration_ms,
    }));
  },

  async getExecution(executionId) {
    const execution = load().executions.find((item) => item.id === executionId);
    if (!execution) throw new ApiError(`Execution "${executionId}" not found`, 404);
    return clone(execution);
  },
};
