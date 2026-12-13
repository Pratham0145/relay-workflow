import { Handle, Position, type NodeProps } from "@xyflow/react";
import { AlertTriangle, Settings2, Trash2 } from "lucide-react";
import { memo } from "react";

import { StatusIcon } from "@/components/common/StatusBadge";
import { cn } from "@/lib/utils";
import { getDefinition } from "@/nodes/definitions";
import { useWorkflowStore, type FlowNode } from "@/store/workflowStore";

import { NodeExecuteButton } from "./NodeExecuteButton";

const STATUS_BORDER = {
  running: "border-primary node-running",
  success: "border-success",
  error: "border-destructive",
  skipped: "border-dashed border-muted-foreground/60",
} as const;

function WorkflowNodeComponent({ id, data, selected }: NodeProps<FlowNode>) {
  const run = useWorkflowStore((state) => state.runs[id]);
  const running = useWorkflowStore((state) => state.runningIds.includes(id));
  const openEditor = useWorkflowStore((state) => state.openEditor);
  const deleteNode = useWorkflowStore((state) => state.deleteNode);

  const definition = getDefinition(data.type);
  const Icon = definition.icon;
  const outputs = definition.outputs(data.parameters);
  const inputs = definition.inputs;
  const issues = definition.validate(data.parameters);
  const status = running ? "running" : run?.status;
  const minHeight = Math.max(60, Math.max(outputs.length, inputs.length) * 24 + 12);

  return (
    <div className="group relative" data-testid={`node-${id}`} data-status={status ?? "idle"}>
      {/* Hover / selection toolbar. The padding bridges the gap so the pointer can reach it. */}
      <div
        className={cn(
          "absolute -top-9 right-0 pb-2 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
          selected ? "opacity-100" : "[@media(hover:hover)]:opacity-0",
        )}
      >
        <div className="flex items-center gap-0.5 rounded-md border border-border bg-popover p-0.5 shadow-node">
          <NodeExecuteButton nodeId={id} variant="icon" />
          <button
            type="button"
            aria-label="Open node editor"
            title="Open"
            onClick={() => openEditor(id)}
            className="nodrag nopan grid size-6 place-items-center rounded-md text-muted-foreground outline-hidden hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Settings2 className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Delete node"
            title="Delete"
            onClick={() => deleteNode(id)}
            className="nodrag nopan grid size-6 place-items-center rounded-md text-muted-foreground outline-hidden hover:bg-destructive/20 hover:text-destructive focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      <div
        style={{ minHeight }}
        className={cn(
          "flex w-56 items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2 shadow-node transition-colors",
          status ? STATUS_BORDER[status] : "border-border",
          selected && "ring-2 ring-primary/70",
          data.settings.disabled && "opacity-50",
        )}
      >
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-md", definition.accent)}>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-foreground">{data.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {data.settings.disabled ? "Disabled" : definition.summary(data.parameters)}
          </p>
        </div>
        <span className="flex shrink-0 flex-col items-center gap-1">
          {status ? <StatusIcon status={status} className="size-4" /> : null}
          {issues.length > 0 ? (
            <span title={issues.map((issue) => issue.message).join("\n")} aria-label={`${issues.length} parameter issue${issues.length === 1 ? "" : "s"}`}>
              <AlertTriangle className="size-3.5 text-warning" />
            </span>
          ) : null}
        </span>
      </div>

      {inputs.map((input, index) => (
        <Handle
          key={input.id}
          id={input.id}
          type="target"
          position={Position.Left}
          style={{ top: `${((index + 1) / (inputs.length + 1)) * 100}%` }}
        >
          {input.label ? (
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] font-medium text-muted-foreground">{input.label}</span>
          ) : null}
        </Handle>
      ))}

      {outputs.map((output, index) => (
        <Handle
          key={output.id}
          id={output.id}
          type="source"
          position={Position.Right}
          style={{ top: `${((index + 1) / (outputs.length + 1)) * 100}%` }}
          className={cn(run?.status === "success" && (run.branch === null || run.branch === output.id) && "border-success! bg-success!")}
        >
          {output.label ? (
            <span className="pointer-events-none absolute bottom-2 left-3 max-w-24 truncate text-[10px] font-medium whitespace-nowrap text-muted-foreground">
              {output.label}
            </span>
          ) : null}
        </Handle>
      ))}
    </div>
  );
}

export const WorkflowNode = memo(WorkflowNodeComponent);
