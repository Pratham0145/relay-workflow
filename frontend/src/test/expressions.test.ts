import { describe, expect, it } from "vitest";

import { combine, evaluateOperator } from "@/lib/conditions";
import { buildExpression, nodeOutputRoot, resolveTemplate, validateTemplate, type ExpressionContext } from "@/lib/expressions";

const context: ExpressionContext = {
  trigger_data: { customer: { name: "John" } },
  nodes: {
    trigger_1: { output: { customer: { name: "John" }, order: { amount: 2500, items: [{ sku: "A-100" }] } } },
    http_1: { output: null },
  },
};

describe("drag-and-drop expressions", () => {
  it("builds the expression for a dragged nested field", () => {
    expect(buildExpression(nodeOutputRoot("previous_node"), ["customer", "name"])).toBe("{{nodes.previous_node.output.customer.name}}");
  });

  it("supports arrays", () => {
    expect(buildExpression(nodeOutputRoot("trigger_1"), ["order", "items", 0, "sku"])).toBe("{{nodes.trigger_1.output.order.items[0].sku}}");
  });
});

describe("expression resolution", () => {
  it("resolves the Nodra conventions", () => {
    expect(resolveTemplate("{{trigger_data.customer}}", context)).toMatchObject({ ok: true, value: { name: "John" } });
    expect(resolveTemplate("{{nodes.trigger_1.output.order.amount}}", context)).toMatchObject({ ok: true, value: 2500 });
    expect(resolveTemplate("Hi {{nodes.trigger_1.output.customer.name}}!", context)).toMatchObject({ ok: true, value: "Hi John!" });
    expect(resolveTemplate("{{nodes.trigger_1.output.order.items[0].sku}}", context)).toMatchObject({ ok: true, value: "A-100" });
  });

  it("reports nodes without output and bad syntax", () => {
    expect(resolveTemplate("{{nodes.http_1.output.status_code}}", context).ok).toBe(false);
    expect(validateTemplate("{{nodes.a.output")).not.toBeNull();
  });
});

describe("conditions", () => {
  it("compares numbers and combines with AND / OR", () => {
    expect(evaluateOperator(2500, "gt", "1000")).toBe(true);
    expect(evaluateOperator("abc", "contains", "x")).toBe(false);
    expect(combine([true, false], "and")).toBe(false);
    expect(combine([true, false], "or")).toBe(true);
  });
});
