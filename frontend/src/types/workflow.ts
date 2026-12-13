/** Shared domain types for the Nodra editor. UI code only ever sees these shapes. */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type NodeType = "manual_trigger" | "http_request" | "set" | "if" | "switch" | "merge";

export type RunStatus = "running" | "success" | "error" | "skipped";

export type NodeSettings = {
  notes: string;
  disabled: boolean;
  continue_on_fail: boolean;
  retry_on_fail: boolean;
  max_tries: number;
};

export type WorkflowNode = {
  id: string;
  type: NodeType;
  name: string;
  position: { x: number; y: number };
  parameters: JsonObject;
  settings: NodeSettings;
};

export type WorkflowEdge = {
  id: string;
  source: string;
  target: string;
  source_handle: string | null;
  target_handle: string | null;
};

export type WorkflowSettings = {
  description: string;
  on_error: "stop" | "continue";
};

export type Workflow = {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  settings: WorkflowSettings;
  updated_at: string;
};

export type WorkflowSummary = { id: string; name: string; updated_at: string };

export type NodeRunError = { message: string; details: string | null };

export type NodeRun = {
  node_id: string;
  node_name: string;
  status: RunStatus;
  started_at: string;
  duration_ms: number;
  /** Output of each upstream node that fed this run, keyed by upstream node id. */
  input: Record<string, JsonValue>;
  output: JsonValue | null;
  /** Output handle the data left through (IF / Switch); null means every output. */
  branch: string | null;
  error: NodeRunError | null;
};

export type ExecutionStatus = "success" | "error";
export type ExecutionMode = "workflow" | "node";

export type ExecutionSummary = {
  id: string;
  workflow_id: string;
  workflow_name: string;
  mode: ExecutionMode;
  status: ExecutionStatus;
  started_at: string;
  duration_ms: number;
};

export type Execution = ExecutionSummary & {
  target_node_id: string | null;
  finished_at: string;
  node_runs: Record<string, NodeRun>;
};

export type ValidationIssue = {
  node_id: string | null;
  field: string | null;
  message: string;
  severity: "error" | "warning";
};

export type ValidationResult = { valid: boolean; issues: ValidationIssue[] };

export const DEFAULT_NODE_SETTINGS: NodeSettings = {
  notes: "",
  disabled: false,
  continue_on_fail: false,
  retry_on_fail: false,
  max_tries: 3,
};

export const DEFAULT_WORKFLOW_SETTINGS: WorkflowSettings = { description: "", on_error: "stop" };
