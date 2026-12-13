import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eraser,
  History,
  Loader2,
  MoreHorizontal,
  PanelLeft,
  Play,
  Save,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Btn } from "@/components/common/controls";
import { NodraLogo } from "@/components/common/NodraLogo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { api, apiBaseUrl, usingMockApi } from "@/services";
import { useWorkflowStore } from "@/store/workflowStore";
import type { ValidationResult } from "@/types/workflow";

import { WorkflowSettingsDialog } from "./WorkflowSettingsDialog";

function ApiStatus() {
  const health = useQuery({ queryKey: ["health"], queryFn: () => api.health(), enabled: !usingMockApi, refetchInterval: 30_000, retry: false });
  if (usingMockApi) {
    return (
      <span title="No API URL is configured, so workflows run in the browser on sample data." className="hidden rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning sm:inline">
        Mock data
      </span>
    );
  }
  const online = health.isSuccess;
  return (
    <span
      title={apiBaseUrl ?? ""}
      className={cn(
        "hidden items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-flex",
        health.isPending ? "bg-muted text-muted-foreground" : online ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {health.isPending ? "Connecting" : online ? "API connected" : "API offline"}
    </span>
  );
}

/** Top toolbar: brand, workflow name and workflow-level actions. */
export function Topbar({ onToggleLibrary }: { onToggleLibrary: () => void }) {
  const workflowName = useWorkflowStore((state) => state.workflowName);
  const workflows = useWorkflowStore((state) => state.workflows);
  const workflowId = useWorkflowStore((state) => state.workflowId);
  const dirty = useWorkflowStore((state) => state.dirty);
  const saving = useWorkflowStore((state) => state.saving);
  const executing = useWorkflowStore((state) => state.executing);
  const hasRuns = useWorkflowStore((state) => Object.keys(state.runs).length > 0);
  const viewingExecutionId = useWorkflowStore((state) => state.viewingExecutionId);
  const store = useWorkflowStore.getState;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const save = async () => {
    if (await store().save()) toast.success("Workflow saved");
  };

  const exportFile = () => {
    const workflow = store().exportWorkflow();
    if (!workflow) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(workflow, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${workflow.name.trim().replace(/[^\w-]+/g, "-").toLowerCase() || "workflow"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (store().importWorkflow(parsed)) toast.success("Workflow imported", { description: "Save to keep the imported nodes." });
      else toast.error("That file does not contain any Nodra nodes");
    } catch {
      toast.error("That file is not valid JSON");
    }
  };

  return (
    <header className="grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-panel px-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Btn size="icon" variant="ghost" className="md:hidden" aria-label="Toggle node library" onClick={onToggleLibrary}>
          <PanelLeft />
        </Btn>
        <span className="flex shrink-0 items-center gap-2">
          <NodraLogo className="size-6" />
          <span className="hidden text-sm font-semibold tracking-tight text-foreground sm:inline">Nodra</span>
        </span>
        <span className="hidden h-5 w-px shrink-0 bg-border sm:block" />
        <input
          aria-label="Workflow name"
          value={workflowName}
          onChange={(event) => store().renameWorkflow(event.target.value)}
          className="h-7 min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-1.5 text-[13px] font-medium text-foreground outline-hidden hover:border-border focus-visible:border-primary focus-visible:bg-field sm:max-w-72"
        />
        {workflows.length > 1 ? (
          <select
            aria-label="Switch workflow"
            value={workflowId ?? ""}
            onChange={(event) => {
              if (dirty && !window.confirm("Discard unsaved changes and switch workflow?")) return;
              void store().load(event.target.value);
            }}
            className="hidden h-7 max-w-40 rounded-md border border-border bg-field px-1.5 text-xs text-muted-foreground outline-hidden lg:block"
          >
            {workflows.map((workflow) => (
              <option key={workflow.id} value={workflow.id}>
                {workflow.name}
              </option>
            ))}
          </select>
        ) : null}
        {dirty ? <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">Unsaved changes</span> : null}
        <ApiStatus />
        {viewingExecutionId ? (
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-primary/15 py-0.5 pr-1 pl-2 text-[11px] font-medium text-primary lg:inline-flex">
            Viewing a past execution
            <button type="button" aria-label="Stop viewing past execution" onClick={() => store().clearRuns()} className="grid size-4 place-items-center rounded-full outline-hidden hover:bg-primary/25 focus-visible:ring-1 focus-visible:ring-ring">
              <X className="size-3" />
            </button>
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <Btn onClick={() => void save()} disabled={!dirty || saving} aria-label="Save">
          {saving ? <Loader2 className="animate-spin" /> : <Save />}
          <span className="hidden md:inline">Save</span>
        </Btn>
        <Btn variant="primary" onClick={() => void store().executeWorkflow()} disabled={executing} aria-label="Execute workflow">
          {executing ? <Loader2 className="animate-spin" /> : <Play />}
          <span className="hidden sm:inline">Execute workflow</span>
        </Btn>
        <Link
          to="/executions"
          aria-label="Executions"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground outline-hidden hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <History className="size-3.5" />
          <span className="hidden lg:inline">Executions</span>
        </Link>
        <Btn size="icon" variant="ghost" className="size-8" aria-label="Settings" title="Workflow settings" onClick={() => setSettingsOpen(true)}>
          <Settings />
        </Btn>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Btn size="icon" variant="ghost" className="size-8" aria-label="More actions">
              <MoreHorizontal />
            </Btn>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              onSelect={async () => {
                const result = await store().validate();
                if (result) setValidation(result);
              }}
            >
              <ShieldCheck />
              Validate workflow
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasRuns} onSelect={() => store().clearRuns()}>
              <Eraser />
              Clear execution data
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={exportFile}>
              <Download />
              Export as JSON
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              <Upload />
              Import from JSON
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label="Import workflow file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importFile(file);
            event.target.value = "";
          }}
        />
      </div>

      <WorkflowSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />

      <Dialog open={validation !== null} onOpenChange={(open) => (open ? undefined : setValidation(null))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {validation?.valid ? <CheckCircle2 className="size-4 text-success" /> : <AlertTriangle className="size-4 text-destructive" />}
              {validation?.valid ? "Workflow is valid" : "Workflow has problems"}
            </DialogTitle>
            <DialogDescription>
              {validation && validation.issues.length === 0 ? "No issues were found." : `${validation?.issues.length ?? 0} finding(s)`}
            </DialogDescription>
          </DialogHeader>
          {validation && validation.issues.length > 0 ? (
            <ul className="scroll-thin max-h-72 space-y-1.5 overflow-y-auto text-xs">
              {validation.issues.map((issue, index) => (
                <li key={index} className="flex items-start gap-2">
                  <AlertTriangle className={cn("mt-0.5 size-3.5 shrink-0", issue.severity === "error" ? "text-destructive" : "text-warning")} />
                  <span className="min-w-0 flex-1 text-foreground">{issue.message}</span>
                  {issue.node_id ? (
                    <Btn
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const nodeId = issue.node_id;
                        setValidation(null);
                        if (nodeId) store().openEditor(nodeId);
                      }}
                    >
                      Open
                    </Btn>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </DialogContent>
      </Dialog>
    </header>
  );
}
