import type {
  Execution,
  ExecutionSummary,
  ValidationResult,
  Workflow,
  WorkflowSummary,
} from "@/types/workflow";

/**
 * The only surface the UI uses to talk to a backend. Both the FastAPI client
 * (httpApi.ts) and the local mock (services/mock/mockApi.ts) implement it.
 */
export interface NodraApi {
  /** GET /health */
  health(): Promise<{ status: string }>;
  /** GET /api/v1/workflows */
  listWorkflows(): Promise<WorkflowSummary[]>;
  /** GET /api/v1/workflows/{workflow_id} */
  getWorkflow(workflowId: string): Promise<Workflow>;
  /** PUT /api/v1/workflows/{workflow_id} */
  saveWorkflow(workflow: Workflow): Promise<Workflow>;
  /** POST /api/v1/workflows/validate */
  validateWorkflow(workflow: Workflow): Promise<ValidationResult>;
  /** POST /api/v1/workflows/{workflow_id}/execute */
  executeWorkflow(workflowId: string, triggerData?: Record<string, unknown>): Promise<Execution>;
  /** POST /api/v1/workflows/{workflow_id}/execute-node/{node_id} */
  executeNode(workflowId: string, nodeId: string, triggerData?: Record<string, unknown>): Promise<Execution>;
  /** GET /api/v1/executions */
  listExecutions(): Promise<ExecutionSummary[]>;
  /** GET /api/v1/executions/{execution_id} */
  getExecution(executionId: string): Promise<Execution>;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly body: string | null;

  constructor(message: string, status: number | null = null, body: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}
