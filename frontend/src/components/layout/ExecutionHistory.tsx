import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { useState } from "react";

import { Btn } from "@/components/common/controls";
import { NodraLogo } from "@/components/common/NodraLogo";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTree } from "@/components/node-editor/DataTree";
import { formatDateTime, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { api } from "@/services";
import { useWorkflowStore } from "@/store/workflowStore";
import type { Execution } from "@/types/workflow";

/** Execution history page: list on the left, per-node input and output on the right. */
export default function ExecutionHistory() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["executions"], queryFn: () => api.listExecutions() });
  const activeId = selectedId ?? list.data?.[0]?.id ?? null;
  const detail = useQuery({
    queryKey: ["execution", activeId],
    queryFn: () => api.getExecution(activeId ?? ""),
    enabled: activeId !== null,
  });

  const openOnCanvas = async (execution: Execution) => {
    const store = useWorkflowStore.getState();
    if (store.status !== "ready" || store.workflowId !== execution.workflow_id) await store.load(execution.workflow_id);
    useWorkflowStore.getState().showExecution(execution);
    void navigate({ to: "/" });
  };

  const runs = detail.data ? Object.values(detail.data.node_runs).sort((a, b) => a.started_at.localeCompare(b.started_at)) : [];

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border bg-panel px-3">
        <NodraLogo className="size-6" />
        <h1 className="text-sm font-semibold text-foreground">Executions</h1>
        <Link to="/" className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground outline-hidden hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft className="size-3.5" />
          Back to editor
        </Link>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[20rem_minmax(0,1fr)]">
        <aside aria-label="Execution list" className="scroll-thin max-h-56 overflow-y-auto border-b border-border bg-panel md:max-h-none md:border-r md:border-b-0">
          {list.isPending ? (
            <p className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Loading executions…
            </p>
          ) : list.isError ? (
            <p className="p-4 text-xs text-destructive">Could not load executions: {list.error.message}</p>
          ) : list.data.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">No executions yet. Run a workflow or a step in the editor and it will show up here.</p>
          ) : (
            <ul>
              {list.data.map((execution) => (
                <li key={execution.id}>
                  <button
                    type="button"
                    aria-current={execution.id === activeId}
                    onClick={() => setSelectedId(execution.id)}
                    className={cn(
                      "block w-full border-b border-border px-3 py-2 text-left outline-hidden hover:bg-accent/40 focus-visible:ring-1 focus-visible:ring-ring",
                      execution.id === activeId && "bg-accent/60",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-foreground">{execution.workflow_name}</span>
                      <StatusBadge status={execution.status} />
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {formatDateTime(execution.started_at)} · {formatDuration(execution.duration_ms)} · {execution.mode === "node" ? "Single step" : "Full workflow"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <main className="scroll-thin min-h-0 overflow-y-auto p-4">
          {detail.isError ? (
            <p className="text-xs text-destructive">Could not load this execution: {detail.error.message}</p>
          ) : !detail.data ? (
            <p className="text-xs text-muted-foreground">{activeId === null ? "Select an execution to inspect it." : "Loading…"}</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-foreground">{detail.data.workflow_name}</h2>
                  <p className="font-mono text-[11px] text-muted-foreground">{detail.data.id}</p>
                </div>
                <Btn onClick={() => void openOnCanvas(detail.data)}>
                  <ExternalLink />
                  Open on canvas
                </Btn>
              </div>
              {runs.map((run) => (
                <details key={run.node_id} className="rounded-md border border-border bg-panel">
                  <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{run.node_name}</span>
                    <span className="text-[11px] text-muted-foreground">{formatDuration(run.duration_ms)}</span>
                    <StatusBadge status={run.status} />
                  </summary>
                  <div className="grid gap-3 border-t border-border p-3 lg:grid-cols-2">
                    <section className="min-w-0">
                      <h3 className="mb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Input</h3>
                      {Object.keys(run.input).length > 0 ? <DataTree data={run.input} root={null} search="" mode="json" /> : <p className="text-xs text-muted-foreground">No input</p>}
                    </section>
                    <section className="min-w-0">
                      <h3 className="mb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Output</h3>
                      {run.error ? (
                        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-xs text-destructive">
                          {run.error.message}
                          {run.error.details ? <pre className="mt-1 font-mono text-[11px] break-words whitespace-pre-wrap text-foreground/90">{run.error.details}</pre> : null}
                        </div>
                      ) : run.output !== null ? (
                        <DataTree data={run.output} root={null} search="" mode="json" />
                      ) : (
                        <p className="text-xs text-muted-foreground">No output</p>
                      )}
                    </section>
                  </div>
                </details>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
