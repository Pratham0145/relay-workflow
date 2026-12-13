import { Field, SelectInput, TextInput } from "@/components/common/controls";
import { MERGE_MODE_LABELS } from "@/nodes/definitions";
import type { MergeMode } from "@/nodes/params";
import { useWorkflowStore } from "@/store/workflowStore";

import { useNodeParams, type NodeEditorProps } from "./types";

const MODE_HELP: Record<MergeMode, string> = {
  append: "Outputs the items of Input 1 followed by the items of Input 2.",
  combine_by_position: "Merges item 1 with item 1, item 2 with item 2, and so on.",
  combine_by_key: "Merges items whose matching fields hold the same value.",
  choose_input: "Passes one input through unchanged and ignores the other.",
};

const MODES = (Object.keys(MERGE_MODE_LABELS) as MergeMode[]).map((value) => ({ value, label: MERGE_MODE_LABELS[value] }));

const INPUTS = [
  { value: "input_1", label: "Input 1" },
  { value: "input_2", label: "Input 2" },
] as const;

const CLASH = [
  { value: "prefer_input_2", label: "Input 2 wins" },
  { value: "prefer_input_1", label: "Input 1 wins" },
] as const;

export function MergeEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("merge", props);
  const edges = useWorkflowStore((state) => state.edges);
  const nodes = useWorkflowStore((state) => state.nodes);
  const connected = (handle: string) => {
    const names = edges
      .filter((edge) => edge.target === props.nodeId && edge.targetHandle === handle)
      .map((edge) => nodes.find((node) => node.id === edge.source)?.data.name ?? edge.source);
    return names.length > 0 ? names.join(", ") : "Not connected";
  };

  return (
    <div className="space-y-4">
      <Field label="Mode" description={MODE_HELP[params.mode]}>
        <SelectInput ariaLabel="Mode" value={params.mode} onChange={(mode) => patch({ mode })} options={MODES} />
      </Field>

      <div className="grid grid-cols-2 gap-2 text-xs">
        {INPUTS.map((input) => (
          <div key={input.value} className="rounded-md border border-border bg-muted/30 p-2">
            <span className="font-medium text-foreground">{input.label}</span>
            <p className="truncate text-muted-foreground">{connected(input.value)}</p>
          </div>
        ))}
      </div>

      {params.mode === "choose_input" ? (
        <Field label="Input to keep">
          <SelectInput ariaLabel="Input to keep" value={params.choose} onChange={(choose) => patch({ choose })} options={INPUTS} />
        </Field>
      ) : null}

      {params.mode === "combine_by_key" ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Input 1 matching field">
            <TextInput aria-label="Input 1 matching field" value={params.match_field_1} placeholder="id" onChange={(event) => patch({ match_field_1: event.target.value })} />
          </Field>
          <Field label="Input 2 matching field">
            <TextInput aria-label="Input 2 matching field" value={params.match_field_2} placeholder="id" onChange={(event) => patch({ match_field_2: event.target.value })} />
          </Field>
        </div>
      ) : null}

      {params.mode === "combine_by_key" || params.mode === "combine_by_position" ? (
        <Field label="When both inputs have the same field" description="Decides which value is kept in the combined item.">
          <SelectInput ariaLabel="When both inputs have the same field" value={params.clash} onChange={(clash) => patch({ clash })} options={CLASH} />
        </Field>
      ) : null}
    </div>
  );
}
