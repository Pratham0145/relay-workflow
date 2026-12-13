import type { JsonValue } from "@/types/workflow";

export type Operator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "starts_with"
  | "ends_with"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "is_empty"
  | "is_not_empty";

export const OPERATORS: { id: Operator; label: string; unary: boolean }[] = [
  { id: "equals", label: "is equal to", unary: false },
  { id: "not_equals", label: "is not equal to", unary: false },
  { id: "contains", label: "contains", unary: false },
  { id: "not_contains", label: "does not contain", unary: false },
  { id: "starts_with", label: "starts with", unary: false },
  { id: "ends_with", label: "ends with", unary: false },
  { id: "gt", label: "is greater than", unary: false },
  { id: "gte", label: "is greater than or equal", unary: false },
  { id: "lt", label: "is less than", unary: false },
  { id: "lte", label: "is less than or equal", unary: false },
  { id: "is_empty", label: "is empty", unary: true },
  { id: "is_not_empty", label: "is not empty", unary: true },
];

export function isUnary(operator: Operator): boolean {
  return operator === "is_empty" || operator === "is_not_empty";
}

function text(value: JsonValue): string {
  if (value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function isEmpty(value: JsonValue): boolean {
  if (value === null || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}

function numeric(value: JsonValue): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return Number.NaN;
}

function equals(left: JsonValue, right: JsonValue): boolean {
  const a = numeric(left);
  const b = numeric(right);
  if (!Number.isNaN(a) && !Number.isNaN(b)) return a === b;
  return text(left) === text(right);
}

export function evaluateOperator(left: JsonValue, operator: Operator, right: JsonValue): boolean {
  switch (operator) {
    case "equals":
      return equals(left, right);
    case "not_equals":
      return !equals(left, right);
    case "contains":
      return Array.isArray(left)
        ? left.some((item) => equals(item, right))
        : text(left).includes(text(right));
    case "not_contains":
      return !evaluateOperator(left, "contains", right);
    case "starts_with":
      return text(left).startsWith(text(right));
    case "ends_with":
      return text(left).endsWith(text(right));
    case "gt":
      return numeric(left) > numeric(right);
    case "gte":
      return numeric(left) >= numeric(right);
    case "lt":
      return numeric(left) < numeric(right);
    case "lte":
      return numeric(left) <= numeric(right);
    case "is_empty":
      return isEmpty(left);
    case "is_not_empty":
      return !isEmpty(left);
  }
}

/** Combines already-evaluated results with AND / OR. An empty list is true. */
export function combine(results: boolean[], combinator: "and" | "or"): boolean {
  if (results.length === 0) return true;
  return combinator === "and" ? results.every(Boolean) : results.some(Boolean);
}
