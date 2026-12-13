/** Graph helpers shared by the canvas, the node editor and the mock engine. */

type Link = { source: string; target: string };

export function parentsOf(nodeId: string, edges: Link[]): string[] {
  return [...new Set(edges.filter((e) => e.target === nodeId).map((e) => e.source))];
}

export function ancestorsOf(nodeId: string, edges: Link[]): string[] {
  const seen = new Set<string>();
  const stack = parentsOf(nodeId, edges);
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined || seen.has(current)) continue;
    seen.add(current);
    stack.push(...parentsOf(current, edges));
  }
  return [...seen];
}

export function descendantsOf(nodeIds: string[], edges: Link[]): string[] {
  const seen = new Set<string>();
  const stack = [...nodeIds];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) continue;
    for (const edge of edges) {
      if (edge.source === current && !seen.has(edge.target)) {
        seen.add(edge.target);
        stack.push(edge.target);
      }
    }
  }
  return [...seen];
}

/** True when adding source -> target would close a loop. */
export function wouldCreateCycle(edges: Link[], source: string, target: string): boolean {
  return source === target || descendantsOf([target], edges).includes(source);
}

/** Kahn topological order. Nodes inside a cycle are appended at the end. */
export function topologicalOrder(nodeIds: string[], edges: Link[]): string[] {
  const known = new Set(nodeIds);
  const indegree = new Map<string, number>(nodeIds.map((id) => [id, 0]));
  const valid = edges.filter((e) => known.has(e.source) && known.has(e.target));
  for (const edge of valid) indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  const queue = nodeIds.filter((id) => (indegree.get(id) ?? 0) === 0);
  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    order.push(current);
    for (const edge of valid) {
      if (edge.source !== current) continue;
      const next = (indegree.get(edge.target) ?? 0) - 1;
      indegree.set(edge.target, next);
      if (next === 0) queue.push(edge.target);
    }
  }
  for (const id of nodeIds) if (!order.includes(id)) order.push(id);
  return order;
}

export function hasCycle(nodeIds: string[], edges: Link[]): boolean {
  return nodeIds.some((id) => descendantsOf([id], edges).includes(id));
}
