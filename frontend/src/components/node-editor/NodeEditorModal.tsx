import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useMemo, useState } from "react";

import { NodeExecuteButton } from "@/components/canvas/NodeExecuteButton";
import { Btn, Segmented } from "@/components/common/controls";
import { buildExpressionContext } from "@/lib/execution-context";
import { cn } from "@/lib/utils";
import { getDefinition } from "@/nodes/definitions";
import { useWorkflowStore } from "@/store/workflowStore";

import { ExpressionDataContext } from "./ExpressionEditor";
import { InputPanel } from "./InputPanel";
import { OutputPanel } from "./OutputPanel";
import { ParametersPanel } from "./ParametersPanel";

type Panel = "input" | "parameters" | "output";

const PANELS = [
  { value: "input", label: "Input" },
  { value: "parameters", label: "Parameters" },
  { value: "output", label: "Output" },
] as const;

/**
 * Full-screen node editor: INPUT | PARAMETERS | OUTPUT.
 * Three columns from the lg breakpoint; below it the panels become tabs.
 */
export function NodeEditorModal() {
  const nodeId = useWorkflowStore((state) => state.editorNodeId);
  const node = useWorkflowStore((state) => state.nodes.find((item) => item.id === state.editorNodeId));
  const nodes = useWorkflowStore((state) => state.nodes);
  const runs = useWorkflowStore((state) => state.runs);
  const openEditor = useWorkflowStore((state) => state.openEditor);
  const [panel, setPanel] = useState<Panel>("parameters");

  const context = useMemo(
    () =>
      buildExpressionContext(
        nodes.map((item) => ({ id: item.id, type: item.data.type })),
        runs,
      ),
    [nodes, runs],
  );

  const open = nodeId !== null && node !== undefined;
  const definition = node ? getDefinition(node.data.type) : null;
  const Icon = definition?.icon;
  const visible = (target: Panel) => (panel === target ? "flex" : "hidden lg:flex");

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : openEditor(null))}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="fixed top-1/2 left-1/2 z-50 flex h-[94dvh] w-[96vw] max-w-[1800px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-overlay outline-hidden"
        >
          {open && definition && Icon ? (
            <ExpressionDataContext.Provider value={context}>
              <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-card px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-md", definition.accent)}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <Dialog.Title className="truncate text-sm font-semibold text-foreground">{node.data.name}</Dialog.Title>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {definition.label} · <code className="font-mono">{node.id}</code>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <NodeExecuteButton nodeId={node.id} variant="full" />
                  <Dialog.Close asChild>
                    <Btn size="icon" variant="ghost" className="size-8" aria-label="Close node editor">
                      <X />
                    </Btn>
                  </Dialog.Close>
                </div>
              </header>

              <div className="border-b border-border px-3 py-2 lg:hidden">
                <Segmented ariaLabel="Editor panel" value={panel} onChange={setPanel} options={PANELS} className="w-full [&>button]:flex-1" />
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(420px,1.15fr)_minmax(0,1fr)]">
                <section aria-label="Input" className={cn("min-h-0 min-w-0 flex-col bg-background/60 lg:border-r lg:border-border", visible("input"))}>
                  <InputPanel nodeId={node.id} />
                </section>
                <section aria-label="Parameters" className={cn("min-h-0 min-w-0 flex-col bg-panel", visible("parameters"))}>
                  <ParametersPanel key={node.id} nodeId={node.id} />
                </section>
                <section aria-label="Output" className={cn("min-h-0 min-w-0 flex-col bg-background/60 lg:border-l lg:border-border", visible("output"))}>
                  <OutputPanel nodeId={node.id} />
                </section>
              </div>
            </ExpressionDataContext.Provider>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
