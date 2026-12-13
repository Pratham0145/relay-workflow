import { Braces, RotateCcw } from "lucide-react";

import { Btn, Field } from "@/components/common/controls";
import { NodeExecuteButton } from "@/components/canvas/NodeExecuteButton";
import { SAMPLE_TRIGGER_DATA } from "@/nodes/definitions";

import { useNodeParams, type NodeEditorProps } from "./types";

export function ManualTriggerEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("manual_trigger", props);

  let error: string | null = null;
  try {
    if (params.test_data.trim() !== "") JSON.parse(params.test_data);
  } catch (cause) {
    error = (cause as Error).message;
  }

  return (
    <div className="space-y-4">
      <p className="rounded-md border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
        This trigger runs when you press <span className="font-medium text-foreground">Execute workflow</span> or{" "}
        <span className="font-medium text-foreground">Execute step</span>. The test data below becomes its output and is
        available to later nodes as <code className="font-mono text-expr">{"{{trigger_data.field}}"}</code>.
      </p>

      <Field
        label="Test data (JSON)"
        description="Sample input used for manual runs."
        action={
          <span className="flex gap-1">
            <Btn
              size="sm"
              variant="ghost"
              disabled={error !== null || params.test_data.trim() === ""}
              onClick={() => patch({ test_data: JSON.stringify(JSON.parse(params.test_data), null, 2) })}
            >
              <Braces />
              Format
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => patch({ test_data: SAMPLE_TRIGGER_DATA })}>
              <RotateCcw />
              Load sample
            </Btn>
          </span>
        }
      >
        <textarea
          aria-label="Test data"
          value={params.test_data}
          spellCheck={false}
          rows={14}
          onChange={(event) => patch({ test_data: event.target.value })}
          className="scroll-thin block w-full resize-y rounded-md border border-border bg-field p-2 font-mono text-xs leading-5 outline-hidden focus-visible:border-primary aria-invalid:border-destructive"
          aria-invalid={error !== null}
        />
        {error ? <p className="text-[11px] text-destructive">Invalid JSON: {error}</p> : null}
      </Field>

      <NodeExecuteButton nodeId={props.nodeId} variant="full" label="Execute step with this data" />
    </div>
  );
}
