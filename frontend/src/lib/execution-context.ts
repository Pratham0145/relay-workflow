import type { ExpressionContext } from "@/lib/expressions";
import type { NodeRun, NodeType } from "@/types/workflow";

/** Builds what expressions can see from the latest run of every node. */
export function buildExpressionContext(
  nodes: { id: string; type: NodeType }[],
  runs: Record<string, NodeRun>,
): ExpressionContext {
  const context: ExpressionContext = { trigger_data: null, nodes: {} };
  for (const node of nodes) {
    const run = runs[node.id];
    const output = run && run.status === "success" ? run.output : null;
    context.nodes[node.id] = { output };
    if (node.type === "manual_trigger" && output !== null && context.trigger_data === null) {
      context.trigger_data = output;
    }
  }
  return context;
}
