import { Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { WorkflowCanvas } from "@/components/canvas/WorkflowCanvas";
import { Btn } from "@/components/common/controls";
import { NodraLogo } from "@/components/common/NodraLogo";
import { NodeLibrary } from "@/components/layout/NodeLibrary";
import { Topbar } from "@/components/layout/Topbar";
import { NodeEditorModal } from "@/components/node-editor/NodeEditorModal";
import { apiBaseUrl } from "@/services";
import { useWorkflowStore } from "@/store/workflowStore";

/** The workflow editor screen: toolbar, node library, canvas and the node editor overlay. */
export default function WorkflowEditor() {
  const status = useWorkflowStore((state) => state.status);
  const loadError = useWorkflowStore((state) => state.loadError);
  const load = useWorkflowStore((state) => state.load);
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    if (useWorkflowStore.getState().status === "idle") void load();
  }, [load]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void useWorkflowStore.getState().save();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (status === "idle" || status === "loading") {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 text-muted-foreground">
        <NodraLogo className="size-9" />
        <span className="inline-flex items-center gap-2 text-xs">
          <Loader2 className="size-3.5 animate-spin" />
          Loading workflow…
        </span>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <NodraLogo className="size-9" />
        <h1 className="text-sm font-semibold text-foreground">The workflow could not be loaded</h1>
        <p className="max-w-md text-xs text-muted-foreground">{loadError}</p>
        {apiBaseUrl ? (
          <p className="max-w-md text-[11px] text-muted-foreground">
            API: <code className="font-mono">{apiBaseUrl}</code>
          </p>
        ) : null}
        <Btn onClick={() => void load()}>
          <RefreshCw />
          Try again
        </Btn>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <h1 className="sr-only">Nodra workflow editor</h1>
      <Topbar onToggleLibrary={() => setLibraryOpen((open) => !open)} />
      <div className="relative flex min-h-0 flex-1">
        <NodeLibrary open={libraryOpen} onClose={() => setLibraryOpen(false)} />
        <main className="min-w-0 flex-1">
          <WorkflowCanvas />
        </main>
      </div>
      <NodeEditorModal />
    </div>
  );
}
