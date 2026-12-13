import type { NodeType, JsonObject } from "@/types/workflow";
import { getDefinition } from "@/nodes/definitions";
import { readParams, toJsonObject, type ParamsByType } from "@/nodes/params";

/** Props every node-specific editor receives. */
export type NodeEditorProps = {
  nodeId: string;
  parameters: JsonObject;
  onChange: (parameters: JsonObject) => void;
};

/** Typed parameters plus a patch function for one node type. */
export function useNodeParams<T extends NodeType>(
  type: T,
  { parameters, onChange }: NodeEditorProps,
): [ParamsByType[T], (patch: Partial<ParamsByType[T]>) => void] {
  const params = readParams<T>(getDefinition(type).defaults(), parameters);
  return [params, (patch) => onChange(toJsonObject({ ...params, ...patch }))];
}
