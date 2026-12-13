import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import { toast } from "sonner";
import { create } from "zustand";

import { ancestorsOf, descendantsOf, wouldCreateCycle } from "@/lib/graph";
import { uid } from "@/lib/id";
import { getDefinition } from "@/nodes/definitions";
import { api } from "@/services";
import { toWorkflow } from "@/services/api/mappers";
import {
  DEFAULT_NODE_SETTINGS,
  DEFAULT_WORKFLOW_SETTINGS,
  type Execution,
  type JsonObject,
  type NodeRun,
  type NodeSettings,
  type NodeType,
  type ValidationResult,
  type Workflow,
  type WorkflowSettings,
  type WorkflowSummary,
} from "@/types/workflow";

export type NodraNodeData = {
  type: NodeType;
  name: string;
  parameters: JsonObject;
  settings: NodeSettings;
};
export type FlowNode = Node<NodraNodeData, "nodra">;

type LoadStatus = "idle" | "loading" | "ready" | "error";

type WorkflowState = {
  status: LoadStatus;
  loadError: string | null;
  workflows: WorkflowSummary[];
  workflowId: string | null;
  workflowName: string;
  workflowSettings: WorkflowSettings;
  nodes: FlowNode[];
  edges: Edge[];
  dirty: boolean;
  saving: boolean;
  runs: Record<string, NodeRun>;
  runningIds: string[];
  executing: boolean;
  /** Set when the canvas shows a past execution opened from the history page. */
  viewingExecutionId: string | null;
  editorNodeId: string | null;

  load: (workflowId?: string) => Promise<void>;
  onNodesChange: (changes: NodeChange<FlowNode>[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  connect: (connection: Connection) => void;
  canConnect: (connection: { source: string | null; target: string | null }) => boolean;
  addNode: (type: NodeType, position?: { x: number; y: number }) => string;
  updateNode: (nodeId: string, patch: Partial<NodraNodeData>) => void;
  duplicateNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  renameWorkflow: (name: string) => void;
  updateWorkflowSettings: (settings: WorkflowSettings) => void;
  openEditor: (nodeId: string | null) => void;
  save: () => Promise<boolean>;
  validate: () => Promise<ValidationResult | null>;
  executeWorkflow: () => Promise<void>;
  executeNode: (nodeId: string) => Promise<void>;
  clearRuns: () => void;
  showExecution: (execution: Execution) => void;
  exportWorkflow: () => Workflow | null;
  importWorkflow: (value: unknown) => boolean;
};

function toFlowNodes(workflow: Workflow): FlowNode[] {
  return workflow.nodes.map((node) => ({
    id: node.id,
    type: "nodra",
    position: node.position,
    data: { type: node.type, name: node.name, parameters: node.parameters, settings: node.settings },
  }));
}

function toFlowEdges(workflow: Workflow): Edge[] {
  return workflow.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.source_handle,
    targetHandle: edge.target_handle,
  }));
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong";
}

function failedRun(nodeId: string, name: string, error: unknown): NodeRun {
  return {
    node_id: nodeId,
    node_name: name,
    status: "error",
    started_at: new Date().toISOString(),
    duration_ms: 0,
    input: {},
    output: null,
    branch: null,
    error: { message: "The execution request failed", details: message(error) },
  };
}


function createInitialWorkflow(): Workflow {
  const triggerId = "manual_trigger_1";
  const setId = "set_1";
  return {
    id: `wf_${uid()}`,
    name: "My first workflow",
    settings: DEFAULT_WORKFLOW_SETTINGS,
    updated_at: new Date().toISOString(),
    nodes: [
      {
        id: triggerId,
        type: "manual_trigger",
        name: "Manual Trigger",
        position: { x: 80, y: 180 },
        parameters: getDefinition("manual_trigger").defaults(),
        settings: DEFAULT_NODE_SETTINGS,
      },
      {
        id: setId,
        type: "set",
        name: "Edit Fields",
        position: { x: 390, y: 180 },
        parameters: {
          mode: "manual",
          fields: [{ id: "starter_message", name: "message", value: "Hello from Nodra", type: "string" }],
          json: '{\n  "message": "Hello from Nodra"\n}',
          keep_other_fields: false,
        },
        settings: DEFAULT_NODE_SETTINGS,
      },
    ],
    edges: [{ id: "edge_starter", source: triggerId, target: setId, source_handle: "main", target_handle: "main" }],
  };
}

export const useWorkflowStore = create<WorkflowState>()((set, get) => {
  function snapshot(): Workflow | null {
    const { workflowId, workflowName, workflowSettings, nodes, edges } = get();
    if (workflowId === null) return null;
    return {
      id: workflowId,
      name: workflowName,
      settings: workflowSettings,
      updated_at: new Date().toISOString(),
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.data.type,
        name: node.data.name,
        position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
        parameters: node.data.parameters,
        settings: node.data.settings,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        source_handle: edge.sourceHandle ?? null,
        target_handle: edge.targetHandle ?? null,
      })),
    };
  }

  function applyWorkflow(workflow: Workflow, dirty: boolean): void {
    set({
      workflowId: workflow.id,
      workflowName: workflow.name,
      workflowSettings: { ...DEFAULT_WORKFLOW_SETTINGS, ...workflow.settings },
      nodes: toFlowNodes(workflow),
      edges: toFlowEdges(workflow),
      dirty,
      runs: {},
      runningIds: [],
      viewingExecutionId: null,
      editorNodeId: null,
    });
  }

  function nextId(prefix: string): string {
    const taken = new Set(get().nodes.map((node) => node.id));
    let index = 1;
    while (taken.has(`${prefix}_${index}`)) index += 1;
    return `${prefix}_${index}`;
  }

  /** Persists pending edits so the backend executes what is on screen. */
  async function saveIfDirty(): Promise<boolean> {
    return get().dirty ? get().save() : true;
  }

  return {
    status: "idle",
    loadError: null,
    workflows: [],
    workflowId: null,
    workflowName: "",
    workflowSettings: DEFAULT_WORKFLOW_SETTINGS,
    nodes: [],
    edges: [],
    dirty: false,
    saving: false,
    runs: {},
    runningIds: [],
    executing: false,
    viewingExecutionId: null,
    editorNodeId: null,

    async load(workflowId) {
      set({ status: "loading", loadError: null });
      try {
        let workflows = await api.listWorkflows();
        if (workflowId === undefined && workflows.length === 0) {
          // The FastAPI PUT endpoint is an upsert, so initialize a usable starter graph.
          const starter = createInitialWorkflow();
          const saved = await api.saveWorkflow(starter);
          workflows = [{ id: saved.id || starter.id, name: starter.name, updated_at: starter.updated_at }];
          applyWorkflow(starter, false);
          set({ status: "ready", workflows });
          return;
        }
        const targetId = workflowId ?? workflows[0]?.id;
        if (targetId === undefined) {
          set({ status: "error", workflows, loadError: "No workflows exist yet." });
          return;
        }
        const workflow = await api.getWorkflow(targetId);
        applyWorkflow(workflow, false);
        set({ status: "ready", workflows });
      } catch (error) {
        set({ status: "error", loadError: message(error) });
      }
    },

    onNodesChange(changes) {
      const structural = changes.some((c) => c.type === "remove" || (c.type === "position" && c.dragging === false));
      const removed = changes.flatMap((c) => (c.type === "remove" ? [c.id] : []));
      set((state) => ({
        nodes: applyNodeChanges(changes, state.nodes),
        dirty: state.dirty || structural,
        editorNodeId: state.editorNodeId !== null && removed.includes(state.editorNodeId) ? null : state.editorNodeId,
      }));
    },

    onEdgesChange(changes) {
      const structural = changes.some((c) => c.type === "remove" || c.type === "add");
      set((state) => ({ edges: applyEdgeChanges(changes, state.edges), dirty: state.dirty || structural }));
    },

    canConnect({ source, target }) {
      if (source === null || target === null) return false;
      return !wouldCreateCycle(get().edges, source, target);
    },

    connect(connection) {
      if (!get().canConnect(connection)) {
        toast.error("That connection would create a loop");
        return;
      }
      set((state) => ({ edges: addEdge({ ...connection, id: `edge_${uid()}` }, state.edges), dirty: true }));
    },

    addNode(type, position) {
      const definition = getDefinition(type);
      const id = nextId(definition.idPrefix);
      const nodes = get().nodes;
      const rightmost = nodes.reduce<FlowNode | null>((best, node) => (!best || node.position.x > best.position.x ? node : best), null);
      const node: FlowNode = {
        id,
        type: "nodra",
        position: position ?? (rightmost ? { x: rightmost.position.x + 300, y: rightmost.position.y } : { x: 0, y: 0 }),
        selected: true,
        data: {
          type,
          name: nodes.some((n) => n.data.name === definition.label) ? `${definition.label} ${id.split("_").pop() ?? ""}` : definition.label,
          parameters: definition.defaults(),
          settings: DEFAULT_NODE_SETTINGS,
        },
      };
      set((state) => ({ nodes: [...state.nodes.map((n) => ({ ...n, selected: false })), node], dirty: true }));
      return id;
    },

    updateNode(nodeId, patch) {
      set((state) => ({
        nodes: state.nodes.map((node) => (node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node)),
        dirty: true,
      }));
    },

    duplicateNode(nodeId) {
      const source = get().nodes.find((node) => node.id === nodeId);
      if (!source) return;
      const id = nextId(getDefinition(source.data.type).idPrefix);
      const copy: FlowNode = {
        id,
        type: "nodra",
        position: { x: source.position.x + 40, y: source.position.y + 90 },
        selected: true,
        data: {
          ...source.data,
          name: `${source.data.name} copy`,
          parameters: JSON.parse(JSON.stringify(source.data.parameters)) as JsonObject,
        },
      };
      set((state) => ({ nodes: [...state.nodes.map((n) => ({ ...n, selected: false })), copy], dirty: true }));
    },

    deleteNode(nodeId) {
      set((state) => {
        const runs = { ...state.runs };
        delete runs[nodeId];
        return {
          nodes: state.nodes.filter((node) => node.id !== nodeId),
          edges: state.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
          runs,
          dirty: true,
          editorNodeId: state.editorNodeId === nodeId ? null : state.editorNodeId,
        };
      });
    },

    renameWorkflow(name) {
      set({ workflowName: name, dirty: true });
    },

    updateWorkflowSettings(settings) {
      set({ workflowSettings: settings, dirty: true });
    },

    openEditor(nodeId) {
      set({ editorNodeId: nodeId });
    },

    async save() {
      const workflow = snapshot();
      if (!workflow || get().saving) return false;
      set({ saving: true });
      try {
        const saved = await api.saveWorkflow(workflow);
        set((state) => ({
          dirty: false,
          workflows: state.workflows.map((item) => (item.id === saved.id ? { ...item, name: workflow.name, updated_at: saved.updated_at } : item)),
        }));
        return true;
      } catch (error) {
        toast.error("Could not save the workflow", { description: message(error) });
        return false;
      } finally {
        set({ saving: false });
      }
    },

    async validate() {
      const workflow = snapshot();
      if (!workflow) return null;
      try {
        return await api.validateWorkflow(workflow);
      } catch (error) {
        toast.error("Validation request failed", { description: message(error) });
        return null;
      }
    },

    async executeWorkflow() {
      const { workflowId, executing, nodes, edges } = get();
      if (workflowId === null || executing) return;
      const triggers = nodes.filter((node) => getDefinition(node.data.type).isTrigger).map((node) => node.id);
      if (triggers.length === 0) {
        toast.error("Add a trigger node before executing the workflow");
        return;
      }
      set({ executing: true, runs: {}, viewingExecutionId: null, runningIds: [...triggers, ...descendantsOf(triggers, edges)] });
      try {
        if (!(await saveIfDirty())) return;
        const triggerNode = nodes.find((node) => node.data.type === "manual_trigger");
        let triggerData: Record<string, unknown> = {};
        if (triggerNode && typeof triggerNode.data.parameters["test_data"] === "string") {
          triggerData = JSON.parse(String(triggerNode.data.parameters["test_data"]));
        }
        const execution = await api.executeWorkflow(workflowId, triggerData);
        set({ runs: execution.node_runs });
        const failed = Object.values(execution.node_runs).find((run) => run.status === "error");
        if (failed) toast.error(`Workflow failed at "${failed.node_name}"`, { description: failed.error?.message ?? "" });
        else toast.success("Workflow executed successfully");
      } catch (error) {
        toast.error("Could not execute the workflow", { description: message(error) });
      } finally {
        set({ executing: false, runningIds: [] });
      }
    },

    async executeNode(nodeId) {
      const { workflowId, executing, nodes, edges, runs } = get();
      const node = nodes.find((item) => item.id === nodeId);
      if (workflowId === null || executing || !node) return;
      const pendingUpstream = ancestorsOf(nodeId, edges).filter((id) => runs[id]?.status !== "success");
      set({ executing: true, viewingExecutionId: null, runningIds: [nodeId, ...pendingUpstream] });
      try {
        if (!(await saveIfDirty())) return;
        const triggerNode = nodes.find((item) => item.data.type === "manual_trigger");
        let triggerData: Record<string, unknown> = {};
        if (triggerNode && typeof triggerNode.data.parameters["test_data"] === "string") {
          triggerData = JSON.parse(String(triggerNode.data.parameters["test_data"]));
        }
        const execution = await api.executeNode(workflowId, nodeId, triggerData);
        set((state) => ({ runs: { ...state.runs, ...execution.node_runs } }));
        const failed = Object.values(execution.node_runs).find((run) => run.status === "error");
        if (failed && failed.node_id !== nodeId) {
          toast.error(`Upstream node "${failed.node_name}" failed`, { description: failed.error?.message ?? "" });
        }
      } catch (error) {
        set((state) => ({ runs: { ...state.runs, [nodeId]: failedRun(nodeId, node.data.name, error) } }));
        toast.error("Could not execute the step", { description: message(error) });
      } finally {
        set({ executing: false, runningIds: [] });
      }
    },

    clearRuns() {
      set({ runs: {}, viewingExecutionId: null });
    },

    showExecution(execution) {
      set({ runs: execution.node_runs, viewingExecutionId: execution.id, editorNodeId: null });
    },

    exportWorkflow() {
      return snapshot();
    },

    importWorkflow(value) {
      const current = get().workflowId;
      if (current === null) return false;
      const imported = toWorkflow(value);
      if (imported.nodes.length === 0) return false;
      // The backend has no "create workflow" endpoint, so an import replaces the open workflow's graph.
      applyWorkflow({ ...imported, id: current, name: imported.name }, true);
      return true;
    },
  };
});
