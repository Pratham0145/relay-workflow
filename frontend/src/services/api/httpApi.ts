import type { Workflow } from "@/types/workflow";

import {
  fromWorkflow,
  toExecution,
  toExecutionSummaries,
  toValidationResult,
  toWorkflow,
  toWorkflowSummaries,
} from "./mappers";
import { ApiError, type NodraApi } from "./types";

/** Client for the existing Nodra FastAPI backend. Contains no mock data. */
export function createHttpApi(baseUrl: string): NodraApi {
  const root = baseUrl.replace(/\/+$/, "");

  async function request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(`${root}${path}`, {
        ...init,
        headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) },
      });
    } catch {
      throw new ApiError(`Could not reach the Nodra API at ${root}. Check that it is running and allows this origin (CORS).`);
    }
    const text = await response.text();
    if (!response.ok) {
      let detail = text;
      try {
        const parsed: unknown = JSON.parse(text);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed) {
          const value = (parsed as { detail: unknown }).detail;
          detail = typeof value === "string" ? value : JSON.stringify(value);
        }
      } catch {
        // keep the raw body
      }
      throw new ApiError(`${response.status} ${response.statusText}${detail ? `: ${detail}` : ""}`, response.status, text);
    }
    if (text === "") return null;
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiError(`The API returned a non-JSON response for ${path}`, response.status, text);
    }
  }

  const post = (path: string, body: unknown) => request(path, { method: "POST", body: JSON.stringify(body) });
  const id = encodeURIComponent;

  return {
    async health() {
      const data = await request("/health");
      const status = typeof data === "object" && data !== null && "status" in data ? String((data as { status: unknown }).status) : "ok";
      return { status };
    },
    async listWorkflows() {
      return toWorkflowSummaries(await request("/api/v1/workflows"));
    },
    async getWorkflow(workflowId) {
      return toWorkflow(await request(`/api/v1/workflows/${id(workflowId)}`));
    },
    async saveWorkflow(workflow: Workflow) {
      const saved = toWorkflow(
        await request(`/api/v1/workflows/${id(workflow.id)}`, { method: "PUT", body: JSON.stringify(fromWorkflow(workflow)) }),
      );
      // Some backends answer PUT with an acknowledgement instead of the document.
      return saved.id === "" ? workflow : saved;
    },
    async validateWorkflow(workflow) {
      return toValidationResult(await post("/api/v1/workflows/validate", fromWorkflow(workflow)));
    },
    async executeWorkflow(workflowId, triggerData = {}) {
      return toExecution(await post(`/api/v1/workflows/${id(workflowId)}/execute`, triggerData));
    },
    async executeNode(workflowId, nodeId, triggerData = {}) {
      return toExecution(await post(`/api/v1/workflows/${id(workflowId)}/execute-node/${id(nodeId)}`, triggerData));
    },
    async listExecutions() {
      return toExecutionSummaries(await request("/api/v1/executions"));
    },
    async getExecution(executionId) {
      return toExecution(await request(`/api/v1/executions/${id(executionId)}`));
    },
  };
}
