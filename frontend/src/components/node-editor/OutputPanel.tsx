import { Clock, Loader2, PlayCircle } from "lucide-react";
import { useState } from "react";

import { NodeExecuteButton } from "@/components/canvas/NodeExecuteButton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatDateTime, formatDuration } from "@/lib/format";
import { getDefinition } from "@/nodes/definitions";
import { useWorkflowStore } from "@/store/workflowStore";

import { DataToolbar, DataViewer, type DataView } from "./DataViewer";

/** RIGHT panel: result of the node being edited. */
export function OutputPanel({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((state) => state.nodes.find((item) => item.id === nodeId));
  const run = useWorkflowStore((state) => state.runs[nodeId]);
  const running = useWorkflowStore((state) => state.runningIds.includes(nodeId));
  const [view, setView] = useState<DataView>("json");
  const [search, setSearch] = useState("");

  const branchLabel =
    node && run?.branch
      ? (getDefinition(node.data.type).outputs(node.data.parameters).find((output) => output.id === run.branch)?.label ?? null)
      : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Output</h3>
        {running ? (
          <StatusBadge status="running" />
        ) : run ? (
          <span className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <StatusBadge status={run.status} />
            <span className="inline-flex items-center gap-1" title={`Started ${formatDateTime(run.started_at)}`}>
              <Clock className="size-3" />
              {formatDuration(run.duration_ms)}
            </span>
          </span>
        ) : null}
      </header>

      {running ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-5 animate-spin text-primary" />
          Executing…
        </div>
      ) : !run ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <div className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
            <PlayCircle className="size-4" />
          </div>
          <p className="text-[13px] font-medium text-foreground">No output yet</p>
          <p className="max-w-64 text-xs text-muted-foreground">
            Execute this step to see what it returns. Nodes before it run first when their data is missing.
          </p>
          <NodeExecuteButton nodeId={nodeId} variant="full" />
        </div>
      ) : run.status === "error" ? (
        <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3">
            <p className="text-[13px] font-medium text-destructive">{run.error?.message ?? "The step failed"}</p>
            {run.error?.details ? (
              <pre className="mt-2 font-mono text-[11px] leading-4 break-words whitespace-pre-wrap text-foreground/90">{run.error.details}</pre>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">Adjust the parameters and execute the step again.</p>
        </div>
      ) : run.status === "skipped" ? (
        <div className="px-6 py-10 text-center text-xs text-muted-foreground">
          <p className="mb-1 text-[13px] font-medium text-foreground">Step was skipped</p>
          It is disabled, or no data reached it in the last run (for example the other branch of an IF was taken).
        </div>
      ) : (
        <>
          <DataToolbar panel="Output" view={view} onViewChange={setView} search={search} onSearchChange={setSearch} copyValue={run.output} />
          {branchLabel ? (
            <p className="border-b border-border bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
              Data left through the <span className="font-medium text-foreground">{branchLabel}</span> output
            </p>
          ) : run.branch ? (
            <p className="border-b border-border bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">No case matched, so the data was dropped.</p>
          ) : null}
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {run.output !== null ? <DataViewer data={run.output} root={null} view={view} search={search} /> : null}
          </div>
        </>
      )}
    </div>
  );
}
