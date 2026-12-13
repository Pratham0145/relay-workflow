import { combine, evaluateOperator, isUnary } from "@/lib/conditions";
import { parsePath, type PathSegment } from "@/lib/expressions";
import { getDefinition } from "@/nodes/definitions";
import { readParams, type KeyValue, type SetFieldType } from "@/nodes/params";
import type { JsonObject, JsonValue, NodeType } from "@/types/workflow";

/**
 * MOCK ENGINE node executors. They really run each node in the browser
 * (HTTP Request performs a real fetch) so the editor is usable without the
 * backend. The FastAPI backend has its own implementations.
 */

export class NodeExecutionError extends Error {
  readonly details: string | null;
  constructor(message: string, details: string | null = null) {
    super(message);
    this.name = "NodeExecutionError";
    this.details = details;
  }
}

export type ExecutorInput = {
  parameters: JsonObject;
  /** Data from the first connected input that delivered data. */
  primary: JsonValue | null;
  /** Data per input handle of this node. */
  byHandle: Record<string, JsonValue>;
  /** Resolves `{{ }}` expressions; throws NodeExecutionError when one cannot be resolved. */
  resolve: (template: string) => JsonValue;
};

export type ExecutorResult = { output: JsonValue; branch: string | null };
export const NO_MATCH_BRANCH = "__none__";

type Executor = (input: ExecutorInput) => Promise<ExecutorResult>;

function asText(value: JsonValue): string {
  if (value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function isPlainObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(text: string, label: string): JsonValue {
  try {
    return JSON.parse(text) as JsonValue;
  } catch (error) {
    throw new NodeExecutionError(`${label} is not valid JSON`, (error as Error).message);
  }
}

function setAtPath(target: JsonObject, segments: PathSegment[], value: JsonValue): void {
  let current: JsonObject = target;
  segments.forEach((segment, index) => {
    const key = String(segment);
    if (index === segments.length - 1) {
      current[key] = value;
      return;
    }
    const next = current[key];
    if (isPlainObject(next)) current = next;
    else {
      const created: JsonObject = {};
      current[key] = created;
      current = created;
    }
  });
}

function getAtPath(source: JsonValue, path: string): JsonValue | undefined {
  let current: JsonValue | undefined = source;
  for (const segment of parsePath(path) ?? [path]) {
    if (Array.isArray(current)) current = typeof segment === "number" ? current[segment] : undefined;
    else if (isPlainObject(current)) current = current[String(segment)];
    else return undefined;
  }
  return current;
}

const manualTrigger: Executor = async ({ parameters }) => {
  const p = readParams<"manual_trigger">(getDefinition("manual_trigger").defaults(), parameters);
  const output = p.test_data.trim() === "" ? {} : parseJson(p.test_data, "Test data");
  return { output, branch: null };
};

const httpRequest: Executor = async ({ parameters, resolve }) => {
  const p = readParams<"http_request">(getDefinition("http_request").defaults(), parameters);
  const rawUrl = asText(resolve(p.url)).trim();
  if (rawUrl === "") throw new NodeExecutionError("URL is required");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new NodeExecutionError(`"${rawUrl}" is not a valid URL`, "Include the protocol, for example https://api.example.com/items");
  }
  const rows = (items: KeyValue[]) =>
    items.filter((row) => row.key.trim() !== "").map((row) => [row.key.trim(), asText(resolve(row.value))] as const);

  for (const [key, value] of rows(p.query)) url.searchParams.append(key, value);

  const headers = new Headers();
  for (const [key, value] of rows(p.headers)) headers.set(key, value);
  if (p.auth_type === "bearer") headers.set("Authorization", `Bearer ${asText(resolve(p.auth_token))}`);
  if (p.auth_type === "basic") {
    headers.set("Authorization", `Basic ${btoa(`${asText(resolve(p.auth_username))}:${asText(resolve(p.auth_password))}`)}`);
  }
  if (p.auth_type === "header") headers.set(p.auth_header_name.trim(), asText(resolve(p.auth_header_value)));

  let body: BodyInit | null = null;
  const canHaveBody = p.method !== "GET" && p.method !== "HEAD";
  if (canHaveBody && p.body_type === "json") {
    const resolved = resolve(p.body);
    body = typeof resolved === "string" ? JSON.stringify(parseJson(resolved, "Body")) : JSON.stringify(resolved);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  } else if (canHaveBody && p.body_type === "form") {
    body = new URLSearchParams(rows(p.body_fields).map(([k, v]) => [k, v]));
  } else if (canHaveBody && p.body_type === "text") {
    body = asText(resolve(p.body));
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, p.timeout_ms));
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, { method: p.method, headers, body, signal: controller.signal });
    text = await response.text();
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new NodeExecutionError(`Request timed out after ${p.timeout_ms} ms`, `${p.method} ${url.toString()}`);
    }
    throw new NodeExecutionError(
      "The request could not be completed",
      `${p.method} ${url.toString()}\n${(error as Error).message}\n\nThe mock engine sends requests from the browser, so the target must be reachable and allow cross-origin requests (CORS). The Nodra backend is not limited by CORS.`,
    );
  } finally {
    clearTimeout(timer);
  }

  const contentType = response.headers.get("content-type") ?? "";
  let parsed: JsonValue = text;
  if (p.response_format === "json") parsed = parseJson(text, "Response body");
  else if (p.response_format === "auto" && contentType.includes("json") && text !== "") {
    try {
      parsed = JSON.parse(text) as JsonValue;
    } catch {
      parsed = text;
    }
  }

  if (p.fail_on_http_error && !response.ok) {
    throw new NodeExecutionError(
      `HTTP ${response.status} ${response.statusText}`.trim(),
      `${p.method} ${url.toString()}\n\n${text.slice(0, 2000)}`,
    );
  }

  const output: JsonObject = { status_code: response.status, status_text: response.statusText };
  if (p.include_headers) output["headers"] = Object.fromEntries(response.headers.entries());
  output["body"] = parsed;
  return { output, branch: null };
};

function coerce(value: JsonValue, type: SetFieldType, name: string): JsonValue {
  switch (type) {
    case "string":
      return asText(value);
    case "number": {
      const number = typeof value === "number" ? value : Number(asText(value));
      if (asText(value).trim() === "" || Number.isNaN(number)) {
        throw new NodeExecutionError(`Field "${name}" expects a number`, `Received: ${JSON.stringify(value)}`);
      }
      return number;
    }
    case "boolean":
      if (typeof value === "boolean") return value;
      if (["true", "1", "yes"].includes(asText(value).toLowerCase())) return true;
      if (["false", "0", "no", ""].includes(asText(value).toLowerCase())) return false;
      throw new NodeExecutionError(`Field "${name}" expects true or false`, `Received: ${JSON.stringify(value)}`);
    case "json":
      return typeof value === "string" ? parseJson(value, `Field "${name}"`) : value;
  }
}

const set: Executor = async ({ parameters, primary, resolve }) => {
  const p = readParams<"set">(getDefinition("set").defaults(), parameters);

  const build = (): JsonObject => {
    if (p.mode === "json") {
      const resolved = resolve(p.json);
      const value = typeof resolved === "string" ? parseJson(resolved, "JSON") : resolved;
      if (!isPlainObject(value)) throw new NodeExecutionError("JSON must be an object, for example { \"field\": \"value\" }");
      return value;
    }
    const fields: JsonObject = {};
    for (const field of p.fields) {
      const name = field.name.trim();
      if (name === "") throw new NodeExecutionError("A field is missing its name");
      const segments = parsePath(name) ?? [name];
      setAtPath(fields, segments, coerce(resolve(field.value), field.type, name));
    }
    return fields;
  };

  const fields = build();
  if (!p.keep_other_fields) return { output: fields, branch: null };
  if (Array.isArray(primary)) {
    return { output: primary.map((item) => (isPlainObject(item) ? { ...item, ...fields } : fields)), branch: null };
  }
  return { output: isPlainObject(primary) ? { ...primary, ...fields } : fields, branch: null };
};

const ifNode: Executor = async ({ parameters, primary, resolve }) => {
  const p = readParams<"if">(getDefinition("if").defaults(), parameters);
  const groupResults = p.groups
    .filter((group) => group.conditions.length > 0)
    .map((group) =>
      combine(
        group.conditions.map((c) =>
          evaluateOperator(resolve(c.left), c.operator, isUnary(c.operator) ? null : resolve(c.right)),
        ),
        group.combinator,
      ),
    );
  const result = combine(groupResults, p.combinator);
  return { output: primary ?? {}, branch: result ? "true" : "false" };
};

const switchNode: Executor = async ({ parameters, primary, resolve }) => {
  const p = readParams<"switch">(getDefinition("switch").defaults(), parameters);
  const value = resolve(p.value);
  const matched = p.rules.find((rule) =>
    evaluateOperator(value, rule.operator, isUnary(rule.operator) ? null : resolve(rule.value)),
  );
  const branch = matched ? matched.id : p.fallback === "default" ? "default" : NO_MATCH_BRANCH;
  return { output: primary ?? {}, branch };
};

const merge: Executor = async ({ parameters, byHandle }) => {
  const p = readParams<"merge">(getDefinition("merge").defaults(), parameters);
  const first = byHandle["input_1"];
  const second = byHandle["input_2"];
  const items = (value: JsonValue | undefined): JsonValue[] =>
    value === undefined ? [] : Array.isArray(value) ? value : [value];
  const join = (a: JsonValue | undefined, b: JsonValue | undefined): JsonValue => {
    if (a === undefined) return b ?? null;
    if (b === undefined) return a;
    if (!isPlainObject(a) || !isPlainObject(b)) return p.clash === "prefer_input_1" ? a : b;
    return p.clash === "prefer_input_1" ? { ...b, ...a } : { ...a, ...b };
  };

  switch (p.mode) {
    case "append":
      return { output: [...items(first), ...items(second)], branch: null };
    case "combine_by_position": {
      const a = items(first);
      const b = items(second);
      const length = Math.max(a.length, b.length);
      return { output: Array.from({ length }, (_, i) => join(a[i], b[i])), branch: null };
    }
    case "combine_by_key": {
      const b = items(second);
      const output = items(first).flatMap((left) => {
        const key = getAtPath(left, p.match_field_1);
        if (key === undefined) return [];
        return b
          .filter((right) => JSON.stringify(getAtPath(right, p.match_field_2)) === JSON.stringify(key))
          .map((right) => join(left, right));
      });
      return { output, branch: null };
    }
    case "choose_input": {
      const chosen = byHandle[p.choose];
      if (chosen === undefined) {
        throw new NodeExecutionError(`Input ${p.choose === "input_1" ? "1" : "2"} delivered no data`, "Connect it, or choose the other input.");
      }
      return { output: chosen, branch: null };
    }
  }
};

export const EXECUTORS: Record<NodeType, Executor> = {
  manual_trigger: manualTrigger,
  http_request: httpRequest,
  set,
  if: ifNode,
  switch: switchNode,
  merge,
};
