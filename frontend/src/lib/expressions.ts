import type { JsonValue } from "@/types/workflow";

/**
 * Nodra expression convention:
 *   {{trigger_data.customer}}
 *   {{nodes.http_1.output.status_code}}
 *   {{nodes.set_1.output.items[0].name}}
 */

export type ExpressionContext = {
  trigger_data: JsonValue | null;
  nodes: Record<string, { output: JsonValue | null }>;
};

export type PathSegment = string | number;

export type Resolution =
  | { ok: true; value: JsonValue; missing: boolean }
  | { ok: false; error: string };

const EXPRESSION_PATTERN = /\{\{([\s\S]*?)\}\}/g;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

export function hasExpression(value: string): boolean {
  return value.includes("{{");
}

/** "customer.items[0].name" -> ["customer", "items", 0, "name"]; null when malformed. */
export function parsePath(path: string): PathSegment[] | null {
  const segments: PathSegment[] = [];
  let rest = path.trim();
  if (rest === "") return null;
  let first = true;
  while (rest.length > 0) {
    let match: RegExpExecArray | null;
    if ((match = /^\[(\d+)\]/.exec(rest))) {
      segments.push(Number(match[1]));
    } else if ((match = /^\[(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\]/.exec(rest))) {
      segments.push((match[1] ?? match[2] ?? "").replace(/\\(.)/g, "$1"));
    } else if ((match = (first ? /^([A-Za-z_$][\w$]*)/ : /^\.([A-Za-z_$][\w$]*)/).exec(rest))) {
      segments.push(match[1] ?? "");
    } else {
      return null;
    }
    rest = rest.slice(match[0].length);
    first = false;
  }
  return segments;
}

/** ["customer", "items", 0, "first name"] -> `customer.items[0]["first name"]` */
export function buildPath(segments: PathSegment[]): string {
  let out = "";
  for (const segment of segments) {
    if (typeof segment === "number") out += `[${segment}]`;
    else if (IDENTIFIER.test(segment)) out += out === "" ? segment : `.${segment}`;
    else out += `[${JSON.stringify(segment)}]`;
  }
  return out;
}

/** Builds the expression inserted when a field is dragged from a data panel. */
export function buildExpression(root: string, segments: PathSegment[]): string {
  const tail = buildPath(segments);
  const joined = tail === "" ? root : tail.startsWith("[") ? `${root}${tail}` : `${root}.${tail}`;
  return `{{${joined}}}`;
}

export function nodeOutputRoot(nodeId: string): string {
  return `nodes.${nodeId}.output`;
}

function walk(start: JsonValue, segments: PathSegment[]): { value: JsonValue; missing: boolean } {
  let current: JsonValue | undefined = start;
  for (const segment of segments) {
    if (current === null || current === undefined || typeof current !== "object") {
      return { value: null, missing: true };
    }
    if (Array.isArray(current)) {
      current = typeof segment === "number" ? current[segment] : undefined;
    } else {
      current = current[String(segment)];
    }
  }
  return current === undefined ? { value: null, missing: true } : { value: current, missing: false };
}

/** Evaluates the inside of one `{{ ... }}`. */
export function evaluateExpression(source: string, context: ExpressionContext): Resolution {
  const segments = parsePath(source);
  if (!segments) return { ok: false, error: `"${source.trim()}" is not a valid expression` };
  const [root, ...rest] = segments;
  if (root === "trigger_data") {
    if (context.trigger_data === null) {
      return { ok: false, error: "No trigger data yet. Execute the trigger first." };
    }
    return { ok: true, ...walk(context.trigger_data, rest) };
  }
  if (root === "nodes") {
    const [nodeId, outputKey, ...tail] = rest;
    if (typeof nodeId !== "string") return { ok: false, error: "Expected nodes.<node_id>.output" };
    if (outputKey !== "output") {
      return { ok: false, error: `Expected nodes.${nodeId}.output` };
    }
    const entry = context.nodes[nodeId];
    if (!entry) return { ok: false, error: `Unknown node "${nodeId}"` };
    if (entry.output === null) {
      return { ok: false, error: `Node "${nodeId}" has no output yet. Execute it first.` };
    }
    return { ok: true, ...walk(entry.output, tail) };
  }
  return {
    ok: false,
    error: `Unknown reference "${String(root)}". Use trigger_data or nodes.<node_id>.output`,
  };
}

function stringify(value: JsonValue): string {
  if (value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * Resolves a parameter value. A value that is exactly one expression keeps the
 * referenced type (object, number, ...); anything else is string interpolation.
 */
export function resolveTemplate(template: string, context: ExpressionContext): Resolution {
  const syntaxError = validateTemplate(template);
  if (syntaxError) return { ok: false, error: syntaxError };
  if (!hasExpression(template)) return { ok: true, value: template, missing: false };

  const single = /^\s*\{\{([\s\S]*?)\}\}\s*$/.exec(template);
  if (single && !(single[1] ?? "").includes("{{")) {
    return evaluateExpression(single[1] ?? "", context);
  }

  let missing = false;
  let failure: string | null = null;
  const value = template.replace(EXPRESSION_PATTERN, (_all, inner: string) => {
    const result = evaluateExpression(inner, context);
    if (!result.ok) {
      failure ??= result.error;
      return "";
    }
    missing ||= result.missing;
    return stringify(result.value);
  });
  return failure ? { ok: false, error: failure } : { ok: true, value, missing };
}

/** Syntax-only check; returns a message or null. */
export function validateTemplate(template: string): string | null {
  const opens = template.split("{{").length - 1;
  const closes = template.split("}}").length - 1;
  if (opens !== closes) return "Unbalanced braces: every {{ needs a closing }}";
  for (const match of template.matchAll(EXPRESSION_PATTERN)) {
    const inner = match[1] ?? "";
    if (inner.trim() === "") return "Empty expression {{ }}";
    if (!parsePath(inner)) return `"${inner.trim()}" is not a valid expression`;
  }
  return null;
}

export type TemplateToken = { text: string; expression: boolean };

/** Splits a template into plain and expression chunks for syntax highlighting. */
export function tokenizeTemplate(template: string): TemplateToken[] {
  const tokens: TemplateToken[] = [];
  let last = 0;
  for (const match of template.matchAll(EXPRESSION_PATTERN)) {
    const index = match.index;
    if (index > last) tokens.push({ text: template.slice(last, index), expression: false });
    tokens.push({ text: match[0], expression: true });
    last = index + match[0].length;
  }
  if (last < template.length) tokens.push({ text: template.slice(last), expression: false });
  return tokens;
}
