import { Loader2, Play } from "lucide-react";

import { Btn } from "@/components/common/controls";
import { cn } from "@/lib/utils";
import { useWorkflowStore } from "@/store/workflowStore";

/** "Execute step" action, used on canvas nodes and inside the node editor. */
export function NodeExecuteButton({
  nodeId,
  variant,
  label = "Execute step",
  className,
}: {
  nodeId: string;
  variant: "icon" | "full";
  label?: string;
  className?: string;
}) {
  const executing = useWorkflowStore((state) => state.executing);
  const running = useWorkflowStore((state) => state.runningIds.includes(nodeId));
  const executeNode = useWorkflowStore((state) => state.executeNode);
  const icon = running ? <Loader2 className="animate-spin" /> : <Play />;

  if (variant === "icon") {
    return (
      <button
        type="button"
        aria-label="Execute step"
        title="Execute step"
        disabled={executing}
        onClick={(event) => {
          event.stopPropagation();
          void executeNode(nodeId);
        }}
        className={cn(
          "nodrag nopan grid size-6 place-items-center rounded-md text-primary outline-hidden transition-colors hover:bg-primary/20 focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-3.5",
          className,
        )}
      >
        {icon}
      </button>
    );
  }
  return (
    <Btn variant="primary" disabled={executing} onClick={() => void executeNode(nodeId)} {...(className ? { className } : {})}>
      {icon}
      {running ? "Executing…" : label}
    </Btn>
  );
}
