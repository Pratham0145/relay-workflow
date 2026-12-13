import { Plus, Trash2 } from "lucide-react";

import { Btn, TextInput } from "@/components/common/controls";
import { uid } from "@/lib/id";
import type { KeyValue } from "@/nodes/params";

import { ExpressionEditor } from "../ExpressionEditor";

/** Editable name/value list used for headers, query parameters and form fields. */
export function KeyValueRows({
  label,
  rows,
  onChange,
  keyPlaceholder,
}: {
  label: string;
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  keyPlaceholder: string;
}) {
  const update = (id: string, patch: Partial<KeyValue>) => onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div key={row.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-2">
          <TextInput
            aria-label={`${label} ${index + 1} name`}
            value={row.key}
            placeholder={keyPlaceholder}
            onChange={(event) => update(row.id, { key: event.target.value })}
          />
          <ExpressionEditor ariaLabel={`${label} ${index + 1} value`} value={row.value} placeholder="Value" onChange={(value) => update(row.id, { value })} />
          <Btn size="icon" variant="danger" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => onChange(rows.filter((item) => item.id !== row.id))}>
            <Trash2 />
          </Btn>
        </div>
      ))}
      <Btn size="sm" variant="ghost" onClick={() => onChange([...rows, { id: uid(), key: "", value: "" }])}>
        <Plus />
        Add {label.toLowerCase()}
      </Btn>
    </div>
  );
}
