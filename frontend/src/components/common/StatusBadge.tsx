import { AlertCircle, CheckCircle2, Loader2, MinusCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import type { RunStatus } from "@/types/workflow";

const STATUS: Record<RunStatus, { label: string; className: string }> = {
  running: { label: "Running", className: "bg-primary/15 text-primary" },
  success: { label: "Success", className: "bg-success/15 text-success" },
  error: { label: "Failed", className: "bg-destructive/15 text-destructive" },
  skipped: { label: "Skipped", className: "bg-muted text-muted-foreground" },
};

export function StatusIcon({ status, className }: { status: RunStatus; className?: string }) {
  const shared = cn("size-3.5 shrink-0", className);
  if (status === "running") return <Loader2 className={cn(shared, "animate-spin text-primary")} />;
  if (status === "success") return <CheckCircle2 className={cn(shared, "text-success")} />;
  if (status === "error") return <AlertCircle className={cn(shared, "text-destructive")} />;
  return <MinusCircle className={cn(shared, "text-muted-foreground")} />;
}

export function StatusBadge({ status }: { status: RunStatus }) {
  const config = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", config.className)}>
      <StatusIcon status={status} className="size-3 text-current" />
      {config.label}
    </span>
  );
}
