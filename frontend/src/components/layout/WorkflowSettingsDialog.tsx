import { useEffect, useState } from "react";

import { Btn, Field, SelectInput, TextInput } from "@/components/common/controls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWorkflowStore } from "@/store/workflowStore";

const ON_ERROR = [
  { value: "stop", label: "Stop the workflow" },
  { value: "continue", label: "Keep running other branches" },
] as const;

export function WorkflowSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const name = useWorkflowStore((state) => state.workflowName);
  const settings = useWorkflowStore((state) => state.workflowSettings);
  const workflowId = useWorkflowStore((state) => state.workflowId);
  const renameWorkflow = useWorkflowStore((state) => state.renameWorkflow);
  const updateWorkflowSettings = useWorkflowStore((state) => state.updateWorkflowSettings);
  const [draftName, setDraftName] = useState(name);
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    if (open) {
      setDraftName(name);
      setDraft(settings);
    }
  }, [open, name, settings]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Workflow settings</DialogTitle>
          <DialogDescription>
            ID <code className="font-mono">{workflowId}</code>
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (draftName.trim() !== "" && draftName !== name) renameWorkflow(draftName.trim());
            if (draft.description !== settings.description || draft.on_error !== settings.on_error) updateWorkflowSettings(draft);
            onOpenChange(false);
          }}
        >
          <Field label="Name">
            <TextInput aria-label="Workflow name" required value={draftName} onChange={(event) => setDraftName(event.target.value)} />
          </Field>
          <Field label="Description">
            <textarea
              aria-label="Workflow description"
              rows={3}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              className="block w-full resize-y rounded-md border border-border bg-field p-2 text-[13px] outline-hidden focus-visible:border-primary"
            />
          </Field>
          <Field label="When a node fails" description="Applies to full workflow executions.">
            <SelectInput ariaLabel="When a node fails" value={draft.on_error} onChange={(on_error) => setDraft({ ...draft, on_error })} options={ON_ERROR} />
          </Field>
          <DialogFooter>
            <Btn variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Btn>
            <Btn variant="primary" type="submit">
              Apply
            </Btn>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
