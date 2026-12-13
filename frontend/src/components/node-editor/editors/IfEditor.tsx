import { Plus, Trash2 } from "lucide-react";

import { Btn, Field, Segmented } from "@/components/common/controls";
import { uid } from "@/lib/id";
import type { Condition, ConditionGroup } from "@/nodes/params";

import { ConditionRow } from "./ConditionRow";
import { useNodeParams, type NodeEditorProps } from "./types";

const COMBINATORS = [
  { value: "and", label: "AND" },
  { value: "or", label: "OR" },
] as const;

const newCondition = (): Condition => ({ id: uid(), left: "", operator: "equals", right: "" });

export function IfEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("if", props);
  const updateGroup = (id: string, change: Partial<ConditionGroup>) =>
    patch({ groups: params.groups.map((group) => (group.id === id ? { ...group, ...change } : group)) });

  return (
    <div className="space-y-4">
      <Field label="Conditions" description="Drag fields from INPUT into Value 1 or Value 2.">
        <div className="space-y-2">
          {params.groups.map((group, groupIndex) => (
            <div key={group.id}>
              {groupIndex > 0 ? (
                <div className="flex justify-center py-1.5">
                  <Segmented ariaLabel="Combine groups with" value={params.combinator} onChange={(combinator) => patch({ combinator })} options={COMBINATORS} />
                </div>
              ) : null}
              <div className="space-y-2 rounded-md border border-border bg-muted/30 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-muted-foreground">Group {groupIndex + 1}</span>
                  <span className="flex items-center gap-2">
                    {group.conditions.length > 1 ? (
                      <Segmented
                        ariaLabel={`Group ${groupIndex + 1} combinator`}
                        value={group.combinator}
                        onChange={(combinator) => updateGroup(group.id, { combinator })}
                        options={COMBINATORS}
                      />
                    ) : null}
                    {params.groups.length > 1 ? (
                      <Btn size="icon" variant="danger" aria-label={`Remove group ${groupIndex + 1}`} onClick={() => patch({ groups: params.groups.filter((item) => item.id !== group.id) })}>
                        <Trash2 />
                      </Btn>
                    ) : null}
                  </span>
                </div>
                {group.conditions.map((condition, index) => (
                  <ConditionRow
                    key={condition.id}
                    label={`Group ${groupIndex + 1} condition ${index + 1}`}
                    left={condition.left}
                    operator={condition.operator}
                    right={condition.right}
                    onChange={(change) =>
                      updateGroup(group.id, { conditions: group.conditions.map((item) => (item.id === condition.id ? { ...item, ...change } : item)) })
                    }
                    onRemove={() => updateGroup(group.id, { conditions: group.conditions.filter((item) => item.id !== condition.id) })}
                  />
                ))}
                <Btn size="sm" variant="ghost" onClick={() => updateGroup(group.id, { conditions: [...group.conditions, newCondition()] })}>
                  <Plus />
                  Add condition
                </Btn>
              </div>
            </div>
          ))}
          <Btn size="sm" onClick={() => patch({ groups: [...params.groups, { id: uid(), combinator: "and", conditions: [newCondition()] }] })}>
            <Plus />
            Add condition group
          </Btn>
        </div>
      </Field>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-md border border-success/40 bg-success/10 p-2">
          <span className="font-medium text-success">true</span>
          <p className="text-muted-foreground">Data continues here when the conditions pass.</p>
        </div>
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2">
          <span className="font-medium text-destructive">false</span>
          <p className="text-muted-foreground">Data continues here when they do not.</p>
        </div>
      </div>
    </div>
  );
}
