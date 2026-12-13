import { Trash2 } from "lucide-react";

import { Btn, SelectInput } from "@/components/common/controls";
import { isUnary, OPERATORS, type Operator } from "@/lib/conditions";

import { ExpressionEditor } from "../ExpressionEditor";

const OPERATOR_OPTIONS = OPERATORS.map((operator) => ({ value: operator.id, label: operator.label }));

/** "Value 1 — operator — Value 2" row shared by the IF and Switch editors. */
export function ConditionRow({
  label,
  left,
  operator,
  right,
  onChange,
  onRemove,
}: {
  label: string;
  /** Omit to hide Value 1 (Switch compares one shared value). */
  left?: string;
  operator: Operator;
  right: string;
  onChange: (patch: { left?: string; operator?: Operator; right?: string }) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_minmax(0,1fr)]">
        {left !== undefined ? (
          <ExpressionEditor ariaLabel={`${label} value 1`} value={left} placeholder="Value 1" onChange={(value) => onChange({ left: value })} />
        ) : null}
        <SelectInput
          ariaLabel={`${label} operator`}
          value={operator}
          onChange={(value) => onChange({ operator: value })}
          options={OPERATOR_OPTIONS}
          className={left === undefined ? "sm:col-span-1" : ""}
        />
        {isUnary(operator) ? null : (
          <div className={left === undefined ? "sm:col-span-2" : ""}>
            <ExpressionEditor ariaLabel={`${label} value 2`} value={right} placeholder="Value 2" onChange={(value) => onChange({ right: value })} />
          </div>
        )}
      </div>
      <Btn size="icon" variant="danger" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove}>
        <Trash2 />
      </Btn>
    </div>
  );
}
