import {
  GitBranch,
  GitMerge,
  Globe,
  MousePointerClick,
  PenLine,
  Signpost,
  type LucideIcon,
} from "lucide-react";

import { isUnary } from "@/lib/conditions";
import { validateTemplate } from "@/lib/expressions";
import { uid } from "@/lib/id";
import type { JsonObject, NodeType } from "@/types/workflow";

import {
  readParams,
  toJsonObject,
  type HttpRequestParams,
  type IfParams,
  type ManualTriggerParams,
  type MergeParams,
  type SetParams,
  type SwitchParams,
} from "./params";

/**
 * Node registry. To add a node type: add it to NodeType, describe it here,
 * register its editor in components/node-editor/editors/index.ts and its
 * executor in services/mock/executors.ts (the real backend runs its own).
 */

export type CategoryId = "triggers" | "core" | "transform" | "flow" | "http" | "ai";

export const CATEGORIES: { id: CategoryId; label: string; emptyHint?: string }[] = [
  { id: "triggers", label: "Triggers" },
  { id: "core", label: "Core nodes" },
  { id: "transform", label: "Data transformation" },
  { id: "flow", label: "Flow control" },
  { id: "http", label: "HTTP / API" },
  { id: "ai", label: "AI nodes", emptyHint: "AI nodes will appear here once they are available." },
];

export type HandleDefinition = { id: string; label: string };
export type FieldIssue = { field: string; message: string };

export type NodeDefinition = {
  type: NodeType;
  label: string;
  description: string;
  category: CategoryId;
  icon: LucideIcon;
  /** Static Tailwind classes for the icon tile. */
  accent: string;
  /** Minimap / accent colour as a CSS variable reference. */
  color: string;
  idPrefix: string;
  isTrigger: boolean;
  inputs: HandleDefinition[];
  outputs: (parameters: JsonObject) => HandleDefinition[];
  defaults: () => JsonObject;
  summary: (parameters: JsonObject) => string;
  validate: (parameters: JsonObject) => FieldIssue[];
};

const MAIN_IN: HandleDefinition[] = [{ id: "main", label: "" }];
const MAIN_OUT: HandleDefinition[] = [{ id: "main", label: "" }];

export const SAMPLE_TRIGGER_DATA = JSON.stringify(
  {
    customer: { name: "John", email: "john@example.com" },
    order: { id: 1001, amount: 2500, items: [{ sku: "A-100", qty: 2 }, { sku: "B-220", qty: 1 }] },
  },
  null,
  2,
);

function templateIssue(field: string, label: string, value: string): FieldIssue[] {
  const error = validateTemplate(value);
  return error ? [{ field, message: `${label}: ${error}` }] : [];
}

function jsonIssue(field: string, label: string, value: string): FieldIssue[] {
  if (value.trim() === "" || value.includes("{{")) return [];
  try {
    JSON.parse(value);
    return [];
  } catch (error) {
    return [{ field, message: `${label} is not valid JSON (${(error as Error).message})` }];
  }
}

const manualTrigger: NodeDefinition = {
  type: "manual_trigger",
  label: "Manual Trigger",
  description: "Starts the workflow when you press Execute, with test data you define.",
  category: "triggers",
  icon: MousePointerClick,
  accent: "bg-node-trigger/15 text-node-trigger",
  color: "var(--node-trigger)",
  idPrefix: "trigger",
  isTrigger: true,
  inputs: [],
  outputs: () => MAIN_OUT,
  defaults: () => toJsonObject({ test_data: SAMPLE_TRIGGER_DATA } satisfies ManualTriggerParams),
  summary: () => "Runs on manual execution",
  validate: (raw) => {
    const p = readParams<"manual_trigger">(manualTrigger.defaults(), raw);
    if (p.test_data.trim() === "") return [];
    try {
      JSON.parse(p.test_data);
      return [];
    } catch (error) {
      return [{ field: "test_data", message: `Test data is not valid JSON (${(error as Error).message})` }];
    }
  },
};

const httpRequest: NodeDefinition = {
  type: "http_request",
  label: "HTTP Request",
  description: "Calls any HTTP API and returns the status code, headers and body.",
  category: "http",
  icon: Globe,
  accent: "bg-node-http/15 text-node-http",
  color: "var(--node-http)",
  idPrefix: "http",
  isTrigger: false,
  inputs: MAIN_IN,
  outputs: () => MAIN_OUT,
  defaults: () =>
    toJsonObject({
      method: "GET",
      url: "",
      auth_type: "none",
      auth_token: "",
      auth_username: "",
      auth_password: "",
      auth_header_name: "X-API-Key",
      auth_header_value: "",
      query: [],
      headers: [],
      body_type: "none",
      body: "",
      body_fields: [],
      timeout_ms: 30000,
      response_format: "auto",
      include_headers: true,
      fail_on_http_error: true,
    } satisfies HttpRequestParams),
  summary: (raw) => {
    const p = readParams<"http_request">(httpRequest.defaults(), raw);
    return p.url ? `${p.method} ${p.url}` : `${p.method} (no URL)`;
  },
  validate: (raw) => {
    const p = readParams<"http_request">(httpRequest.defaults(), raw);
    const issues: FieldIssue[] = [];
    if (p.url.trim() === "") issues.push({ field: "url", message: "URL is required" });
    else if (!p.url.includes("{{") && !/^https?:\/\//i.test(p.url.trim())) {
      issues.push({ field: "url", message: "URL must start with http:// or https://" });
    }
    issues.push(...templateIssue("url", "URL", p.url));
    for (const row of [...p.query, ...p.headers, ...p.body_fields]) {
      if (row.key.trim() === "") issues.push({ field: row.id, message: "A name is missing in a key/value row" });
      issues.push(...templateIssue(row.id, row.key || "Row", row.value));
    }
    if (p.auth_type === "bearer" && p.auth_token.trim() === "") {
      issues.push({ field: "auth_token", message: "Bearer token is required" });
    }
    if (p.auth_type === "basic" && p.auth_username.trim() === "") {
      issues.push({ field: "auth_username", message: "Username is required for basic auth" });
    }
    if (p.auth_type === "header" && p.auth_header_name.trim() === "") {
      issues.push({ field: "auth_header_name", message: "Header name is required for header auth" });
    }
    if (p.body_type === "json") issues.push(...jsonIssue("body", "Body", p.body));
    if (!(p.timeout_ms > 0)) issues.push({ field: "timeout_ms", message: "Timeout must be greater than 0" });
    return issues;
  },
};

const set: NodeDefinition = {
  type: "set",
  label: "Edit Fields (Set)",
  description: "Adds, changes or removes fields on the data passing through.",
  category: "core",
  icon: PenLine,
  accent: "bg-node-data/15 text-node-data",
  color: "var(--node-data)",
  idPrefix: "set",
  isTrigger: false,
  inputs: MAIN_IN,
  outputs: () => MAIN_OUT,
  defaults: () =>
    toJsonObject({
      mode: "manual",
      fields: [{ id: uid(), name: "", value: "", type: "string" }],
      json: "{\n  \n}",
      keep_other_fields: false,
    } satisfies SetParams),
  summary: (raw) => {
    const p = readParams<"set">(set.defaults(), raw);
    if (p.mode === "json") return "Sets fields from JSON";
    const names = p.fields.map((f) => f.name).filter(Boolean);
    return names.length > 0 ? `Sets ${names.join(", ")}` : "No fields yet";
  },
  validate: (raw) => {
    const p = readParams<"set">(set.defaults(), raw);
    const issues: FieldIssue[] = [];
    if (p.mode === "json") {
      issues.push(...jsonIssue("json", "JSON", p.json), ...templateIssue("json", "JSON", p.json));
      return issues;
    }
    const seen = new Set<string>();
    for (const field of p.fields) {
      const name = field.name.trim();
      if (name === "") issues.push({ field: field.id, message: "A field is missing its name" });
      else if (seen.has(name)) issues.push({ field: field.id, message: `Field "${name}" is defined twice` });
      seen.add(name);
      issues.push(...templateIssue(field.id, name || "Field", field.value));
      if (field.type === "number" && !field.value.includes("{{") && Number.isNaN(Number(field.value))) {
        issues.push({ field: field.id, message: `"${name || "Field"}" must be a number` });
      }
      if (field.type === "json") issues.push(...jsonIssue(field.id, name || "Field", field.value));
    }
    return issues;
  },
};

const ifNode: NodeDefinition = {
  type: "if",
  label: "IF",
  description: "Routes data to the true or false output depending on conditions.",
  category: "flow",
  icon: GitBranch,
  accent: "bg-node-flow/15 text-node-flow",
  color: "var(--node-flow)",
  idPrefix: "if",
  isTrigger: false,
  inputs: MAIN_IN,
  outputs: () => [
    { id: "true", label: "true" },
    { id: "false", label: "false" },
  ],
  defaults: () =>
    toJsonObject({
      combinator: "and",
      groups: [
        { id: uid(), combinator: "and", conditions: [{ id: uid(), left: "", operator: "equals", right: "" }] },
      ],
    } satisfies IfParams),
  summary: (raw) => {
    const p = readParams<"if">(ifNode.defaults(), raw);
    const count = p.groups.reduce((sum, g) => sum + g.conditions.length, 0);
    return `${count} condition${count === 1 ? "" : "s"}`;
  },
  validate: (raw) => {
    const p = readParams<"if">(ifNode.defaults(), raw);
    const issues: FieldIssue[] = [];
    const conditions = p.groups.flatMap((g) => g.conditions);
    if (conditions.length === 0) issues.push({ field: "groups", message: "Add at least one condition" });
    for (const c of conditions) {
      if (c.left.trim() === "") issues.push({ field: c.id, message: "A condition is missing Value 1" });
      issues.push(...templateIssue(c.id, "Value 1", c.left));
      if (!isUnary(c.operator)) issues.push(...templateIssue(c.id, "Value 2", c.right));
    }
    return issues;
  },
};

const switchNode: NodeDefinition = {
  type: "switch",
  label: "Switch",
  description: "Sends data to the first matching case, or to a default output.",
  category: "flow",
  icon: Signpost,
  accent: "bg-node-flow/15 text-node-flow",
  color: "var(--node-flow)",
  idPrefix: "switch",
  isTrigger: false,
  inputs: MAIN_IN,
  outputs: (raw) => {
    const p = readParams<"switch">(switchNode.defaults(), raw);
    const outputs = p.rules.map((rule, index) => ({ id: rule.id, label: rule.label || `case ${index + 1}` }));
    if (p.fallback === "default") outputs.push({ id: "default", label: "default" });
    return outputs;
  },
  defaults: () =>
    toJsonObject({
      value: "",
      rules: [{ id: uid(), label: "", operator: "equals", value: "" }],
      fallback: "default",
    } satisfies SwitchParams),
  summary: (raw) => {
    const p = readParams<"switch">(switchNode.defaults(), raw);
    return `${p.rules.length} case${p.rules.length === 1 ? "" : "s"}${p.fallback === "default" ? " + default" : ""}`;
  },
  validate: (raw) => {
    const p = readParams<"switch">(switchNode.defaults(), raw);
    const issues: FieldIssue[] = [];
    if (p.value.trim() === "") issues.push({ field: "value", message: "Value to check is required" });
    issues.push(...templateIssue("value", "Value to check", p.value));
    if (p.rules.length === 0) issues.push({ field: "rules", message: "Add at least one case" });
    for (const rule of p.rules) issues.push(...templateIssue(rule.id, rule.label || "Case", rule.value));
    return issues;
  },
};

const merge: NodeDefinition = {
  type: "merge",
  label: "Merge",
  description: "Combines the data arriving on its two inputs.",
  category: "transform",
  icon: GitMerge,
  accent: "bg-node-data/15 text-node-data",
  color: "var(--node-data)",
  idPrefix: "merge",
  isTrigger: false,
  inputs: [
    { id: "input_1", label: "1" },
    { id: "input_2", label: "2" },
  ],
  outputs: () => MAIN_OUT,
  defaults: () =>
    toJsonObject({
      mode: "append",
      match_field_1: "id",
      match_field_2: "id",
      choose: "input_1",
      clash: "prefer_input_2",
    } satisfies MergeParams),
  summary: (raw) => {
    const p = readParams<"merge">(merge.defaults(), raw);
    return MERGE_MODE_LABELS[p.mode];
  },
  validate: (raw) => {
    const p = readParams<"merge">(merge.defaults(), raw);
    if (p.mode !== "combine_by_key") return [];
    const issues: FieldIssue[] = [];
    if (p.match_field_1.trim() === "") issues.push({ field: "match_field_1", message: "Input 1 matching field is required" });
    if (p.match_field_2.trim() === "") issues.push({ field: "match_field_2", message: "Input 2 matching field is required" });
    return issues;
  },
};

export const MERGE_MODE_LABELS: Record<MergeParams["mode"], string> = {
  append: "Append",
  combine_by_position: "Combine by position",
  combine_by_key: "Combine by matching fields",
  choose_input: "Choose one input",
};

export const NODE_DEFINITIONS: Record<NodeType, NodeDefinition> = {
  manual_trigger: manualTrigger,
  http_request: httpRequest,
  set,
  if: ifNode,
  switch: switchNode,
  merge,
};

export const NODE_TYPES = Object.keys(NODE_DEFINITIONS) as NodeType[];

export function getDefinition(type: NodeType): NodeDefinition {
  return NODE_DEFINITIONS[type];
}

export function isNodeType(value: unknown): value is NodeType {
  return typeof value === "string" && value in NODE_DEFINITIONS;
}
