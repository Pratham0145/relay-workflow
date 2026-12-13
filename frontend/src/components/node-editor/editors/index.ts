import type { ComponentType } from "react";

import type { NodeType } from "@/types/workflow";

import { HttpRequestEditor } from "./HttpRequestEditor";
import { IfEditor } from "./IfEditor";
import { ManualTriggerEditor } from "./ManualTriggerEditor";
import { MergeEditor } from "./MergeEditor";
import { SetEditor } from "./SetEditor";
import { SwitchEditor } from "./SwitchEditor";
import type { NodeEditorProps } from "./types";

/** One parameter editor per node type. Register new node editors here. */
export const NODE_EDITORS: Record<NodeType, ComponentType<NodeEditorProps>> = {
  manual_trigger: ManualTriggerEditor,
  http_request: HttpRequestEditor,
  set: SetEditor,
  if: IfEditor,
  switch: SwitchEditor,
  merge: MergeEditor,
};
