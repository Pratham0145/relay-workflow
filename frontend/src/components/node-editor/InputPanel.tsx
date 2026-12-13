import { ChevronDown, ChevronRight, MousePointerClick, Play, Unplug } from "lucide-react";
import { useState } from "react";

import { Btn } from "@/components/common/controls";
import { StatusIcon } from "@/components/common/StatusBadge";
import { nodeOutputRoot } from "@/lib/expressions";
import { ancestorsOf, parentsOf } from "@/lib/graph";
import { getDefinition } from "@/nodes/definitions";
import { useWorkflowStore, type FlowNode } from "@/store/workflowStore";

import { DataToolbar, DataViewer, type DataView } from "./DataViewer";

function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <div className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-4">{icon}</div>
      <p className="text-[13px] font-medium text-foreground">{title}</p>
      <div className="max-w-64 space-y-3 text-xs text-muted-foreground">{children}</div>
    </div>
  );
}

function SourceSection({ node, direct, view, search }: { node: FlowNode; direct: boolean; view: DataView; search: string }) {
  const run = useWorkflowStore((state) => state.runs[node.id]);
  const executing = useWorkflowStore((state) => state.executing);
  const executeNode = useWorkflowStore((state) => state.executeNode);
  const [open, setOpen] = useState(direct);
  const definition = getDefinition(node.data.type);
  const Icon = definition.icon;
  const hasData = run?.status === "success" && run.output !== null;

  return (
    <section className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left outline-hidden hover:bg-accent/40 focus-visible:ring-1 focus-visible:ring-ring"
      >
        {open ? <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />}
        <span className={`grid size-5 shrink-0 place-items-center rounded-sm ${definition.accent}`}>
          <Icon className="size-3" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{node.data.name}</span>
        <code className="shrink-0 font-mono text-[10.5px] text-muted-foreground">{node.id}</code>
        {run ? <StatusIcon status={run.status} /> : null}
      </button>

      {open ? (
        hasData && run.output !== null ? (
          <div className="px-2 pb-2">
            <DataViewer data={run.output} root={nodeOutputRoot(node.id)} view={view} search={search} />
          </div>
        ) : (
          <div className="space-y-2 px-3 pb-3 text-xs text-muted-foreground">
            <p>
              {run?.status === "error"
                ? `This node failed: ${run.error?.message ?? "unknown error"}`
                : run?.status === "skipped"
                  ? "This node was skipped in the last run, so it produced no data."
                  : "No execution data yet. Run this node to see the fields you can map."}
            </p>
            <Btn size="sm" disabled={executing} onClick={() => void executeNode(node.id)}>
              <Play />
              Execute {node.data.name}
            </Btn>
          </div>
        )
      ) : null}
    </section>
  );
}

/** LEFT panel: execution data of the nodes that feed the node being edited. */
export function InputPanel({ nodeId }: { nodeId: string }) {
  const nodes = useWorkflowStore((state) => state.nodes);
  const edges = useWorkflowStore((state) => state.edges);
  const node = nodes.find((item) => item.id === nodeId);
  const [view, setView] = useState<DataView>("schema");
  const [search, setSearch] = useState("");

  const parentIds = parentsOf(nodeId, edges);
  const earlierIds = ancestorsOf(nodeId, edges).filter((id) => !parentIds.includes(id));
  const byId = (ids: string[]) => ids.flatMap((id) => nodes.find((item) => item.id === id) ?? []);
  const parents = byId(parentIds);
  const earlier = byId(earlierIds);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-border px-3 py-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Input</h3>
        {parents.length > 0 ? <span className="text-[11px] text-muted-foreground">Drag a field into a parameter</span> : null}
      </header>

      {parents.length === 0 ? (
        node && getDefinition(node.data.type).isTrigger ? (
          <Empty icon={<MousePointerClick />} title="Triggers have no input">
            <p>A trigger starts the workflow. Its test data is defined in the parameters.</p>
          </Empty>
        ) : (
          <Empty icon={<Unplug />} title="No input connected">
            <p>Connect another node to this node's input on the canvas to map its data here.</p>
          </Empty>
        )
      ) : (
        <>
          <DataToolbar panel="Input" view={view} onViewChange={setView} search={search} onSearchChange={setSearch} />
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            {parents.map((parent) => (
              <SourceSection key={parent.id} node={parent} direct view={view} search={search} />
            ))}
            {earlier.length > 0 ? (
              <>
                <p className="border-y border-border bg-muted/40 px-3 py-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Earlier nodes
                </p>
                {earlier.map((ancestor) => (
                  <SourceSection key={ancestor.id} node={ancestor} direct={false} view={view} search={search} />
                ))}
              </>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
