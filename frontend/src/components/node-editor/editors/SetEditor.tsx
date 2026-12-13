import { Plus, Trash2 } from "lucide-react";

import { Btn, Field, Segmented, SelectInput, TextInput, ToggleRow } from "@/components/common/controls";
import { uid } from "@/lib/id";
import type { SetField } from "@/nodes/params";

import { ExpressionEditor } from "../ExpressionEditor";
import { useNodeParams, type NodeEditorProps } from "./types";

const MODES = [
  { value: "manual", label: "Manual mapping" },
  { value: "json", label: "JSON" },
] as const;

const TYPES = [
  { value: "string", label: "String" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "json", label: "Object / Array" },
] as const;

export function SetEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("set", props);
  const update = (id: string, change: Partial<SetField>) =>
    patch({ fields: params.fields.map((field) => (field.id === id ? { ...field, ...change } : field)) });

  return (
    <div className="space-y-4">
      <Field label="Mode">
        <Segmented ariaLabel="Mode" value={params.mode} onChange={(mode) => patch({ mode })} options={MODES} />
      </Field>

      {params.mode === "manual" ? (
        <Field label="Fields to set" description="Drag fields from INPUT into a value. Use dots in a name (customer.name) to create nested objects.">
          <div className="space-y-2">
            {params.fields.map((field, index) => (
              <div key={field.id} className="space-y-2 rounded-md border border-border bg-muted/30 p-2">
                <div className="grid grid-cols-[minmax(0,1fr)_8.5rem_auto] gap-2">
                  <TextInput
                    aria-label={`Field ${index + 1} name`}
                    value={field.name}
                    placeholder="Field name"
                    onChange={(event) => update(field.id, { name: event.target.value })}
                  />
                  <SelectInput ariaLabel={`Field ${index + 1} type`} value={field.type} onChange={(type) => update(field.id, { type })} options={TYPES} />
                  <Btn
                    size="icon"
                    variant="danger"
                    aria-label={`Remove field ${index + 1}`}
                    onClick={() => patch({ fields: params.fields.filter((item) => item.id !== field.id) })}
                  >
                    <Trash2 />
                  </Btn>
                </div>
                <ExpressionEditor
                  ariaLabel={`Field ${index + 1} value`}
                  value={field.value}
                  placeholder="Value"
                  multiline={field.type === "json"}
                  onChange={(value) => update(field.id, { value })}
                />
              </div>
            ))}
            <Btn size="sm" onClick={() => patch({ fields: [...params.fields, { id: uid(), name: "", value: "", type: "string" }] })}>
              <Plus />
              Add field
            </Btn>
          </div>
        </Field>
      ) : (
        <Field label="JSON" description="An object whose keys become the output fields. Expressions are allowed inside strings.">
          <ExpressionEditor ariaLabel="JSON" multiline value={params.json} placeholder={'{\n  "field": "value"\n}'} onChange={(json) => patch({ json })} />
        </Field>
      )}

      <ToggleRow
        label="Keep other input fields"
        description="On: add these fields to the incoming data. Off: output only the fields defined here."
        checked={params.keep_other_fields}
        onChange={(keep_other_fields) => patch({ keep_other_fields })}
      />
    </div>
  );
}
