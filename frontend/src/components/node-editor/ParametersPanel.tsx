import { AlertTriangle, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Btn, Field, Segmented, TextInput, ToggleRow } from "@/components/common/controls";
import { copyText } from "@/lib/format";
import { getDefinition } from "@/nodes/definitions";
import { useWorkflowStore } from "@/store/workflowStore";
import type { NodeSettings } from "@/types/workflow";

import { NODE_EDITORS } from "./editors";

const TABS = [
  { value: "parameters", label: "Parameters" },
  { value: "settings", label: "Settings" },
] as const;

/** CENTER panel: node-specific parameters plus the settings every node shares. */
export function ParametersPanel({ nodeId }: { nodeId: string }) {
  const node = useWorkflowStore((state) => state.nodes.find((item) => item.id === nodeId));
  const updateNode = useWorkflowStore((state) => state.updateNode);
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("parameters");
  if (!node) return null;

  const definition = getDefinition(node.data.type);
  const Editor = NODE_EDITORS[node.data.type];
  const issues = definition.validate(node.data.parameters);
  const settings = node.data.settings;
  const patchSettings = (patch: Partial<NodeSettings>) => updateNode(nodeId, { settings: { ...settings, ...patch } });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <Segmented ariaLabel="Node configuration" value={tab} onChange={setTab} options={TABS} />
        {issues.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning">
            <AlertTriangle className="size-3.5" />
            {issues.length} issue{issues.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">
        {tab === "parameters" ? (
          <div className="space-y-4">
            <p className="text-xs leading-5 text-muted-foreground">{definition.description}</p>
            {issues.length > 0 ? (
              <ul role="alert" aria-label="Parameter issues" className="space-y-1 rounded-md border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning">
                {issues.map((issue, index) => (
                  <li key={`${issue.field}-${index}`} className="flex gap-1.5">
                    <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                    {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
            <Editor nodeId={nodeId} parameters={node.data.parameters} onChange={(parameters) => updateNode(nodeId, { parameters })} />
          </div>
        ) : (
          <div className="space-y-5">
            <Field label="Node name">
              <TextInput aria-label="Node name" value={node.data.name} onChange={(event) => updateNode(nodeId, { name: event.target.value })} />
            </Field>
            <Field label="Node ID" description="Use this ID in expressions: {{nodes.<id>.output.field}}">
              <div className="flex gap-2">
                <TextInput aria-label="Node ID" readOnly value={nodeId} className="font-mono text-xs" />
                <Btn
                  size="icon"
                  className="size-8"
                  aria-label="Copy node ID"
                  onClick={async () => {
                    if (await copyText(nodeId)) toast.success("Node ID copied");
                  }}
                >
                  <Copy />
                </Btn>
              </div>
            </Field>
            <Field label="Notes">
              <textarea
                aria-label="Notes"
                value={settings.notes}
                rows={3}
                placeholder="What does this step do?"
                onChange={(event) => patchSettings({ notes: event.target.value })}
                className="block w-full resize-y rounded-md border border-border bg-field p-2 text-[13px] outline-hidden placeholder:text-muted-foreground/70 focus-visible:border-primary"
              />
            </Field>
            <ToggleRow
              label="Continue on fail"
              description="If this step fails, output the error as data and keep the workflow running."
              checked={settings.continue_on_fail}
              onChange={(continue_on_fail) => patchSettings({ continue_on_fail })}
            />
            <ToggleRow
              label="Retry on fail"
              description="Run the step again before giving up."
              checked={settings.retry_on_fail}
              onChange={(retry_on_fail) => patchSettings({ retry_on_fail })}
            />
            {settings.retry_on_fail ? (
              <Field label="Max tries">
                <TextInput
                  aria-label="Max tries"
                  type="number"
                  min={2}
                  max={10}
                  value={settings.max_tries}
                  onChange={(event) => patchSettings({ max_tries: Math.min(10, Math.max(2, Number(event.target.value) || 2)) })}
                />
              </Field>
            ) : null}
            <ToggleRow
              label="Disable node"
              description="A disabled node is skipped, and so is everything that only receives data from it."
              checked={settings.disabled}
              onChange={(disabled) => patchSettings({ disabled })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
