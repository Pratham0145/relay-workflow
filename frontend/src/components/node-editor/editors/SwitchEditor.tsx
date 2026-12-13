import { Plus } from "lucide-react";

import { Btn, Field, SelectInput, TextInput } from "@/components/common/controls";
import { uid } from "@/lib/id";
import type { SwitchRule } from "@/nodes/params";

import { ExpressionEditor } from "../ExpressionEditor";
import { ConditionRow } from "./ConditionRow";
import { useNodeParams, type NodeEditorProps } from "./types";

const FALLBACKS = [
  { value: "default", label: "Send to a default output" },
  { value: "none", label: "Drop the data" },
] as const;

export function SwitchEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("switch", props);
  const update = (id: string, change: Partial<SwitchRule>) =>
    patch({ rules: params.rules.map((rule) => (rule.id === id ? { ...rule, ...change } : rule)) });

  return (
    <div className="space-y-4">
      <Field label="Value to check" description="Compared against each case in order; the first match wins.">
        <ExpressionEditor ariaLabel="Value to check" value={params.value} placeholder="{{nodes.node_id.output.status}}" onChange={(value) => patch({ value })} />
      </Field>

      <Field label="Cases" description="Each case adds an output on the node.">
        <div className="space-y-2">
          {params.rules.map((rule, index) => (
            <div key={rule.id} className="space-y-2 rounded-md border border-border bg-muted/30 p-2">
              <TextInput
                aria-label={`Case ${index + 1} output name`}
                value={rule.label}
                placeholder={`Output name (case ${index + 1})`}
                onChange={(event) => update(rule.id, { label: event.target.value })}
              />
              <ConditionRow
                label={`Case ${index + 1}`}
                operator={rule.operator}
                right={rule.value}
                onChange={(change) =>
                  update(rule.id, {
                    ...(change.operator !== undefined ? { operator: change.operator } : {}),
                    ...(change.right !== undefined ? { value: change.right } : {}),
                  })
                }
                onRemove={() => patch({ rules: params.rules.filter((item) => item.id !== rule.id) })}
              />
            </div>
          ))}
          <Btn size="sm" onClick={() => patch({ rules: [...params.rules, { id: uid(), label: "", operator: "equals", value: "" }] })}>
            <Plus />
            Add case
          </Btn>
        </div>
      </Field>

      <Field label="When no case matches">
        <SelectInput ariaLabel="When no case matches" value={params.fallback} onChange={(fallback) => patch({ fallback })} options={FALLBACKS} />
      </Field>
    </div>
  );
}
