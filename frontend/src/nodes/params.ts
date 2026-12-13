import type { Operator } from "@/lib/conditions";
import type { JsonObject, NodeType } from "@/types/workflow";

/** Parameter shapes stored in `node.parameters`, one per node type. */

export type KeyValue = { id: string; key: string; value: string };

export type ManualTriggerParams = { test_data: string };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export type HttpRequestParams = {
  method: HttpMethod;
  url: string;
  auth_type: "none" | "bearer" | "basic" | "header";
  auth_token: string;
  auth_username: string;
  auth_password: string;
  auth_header_name: string;
  auth_header_value: string;
  query: KeyValue[];
  headers: KeyValue[];
  body_type: "none" | "json" | "form" | "text";
  body: string;
  body_fields: KeyValue[];
  timeout_ms: number;
  response_format: "auto" | "json" | "text";
  include_headers: boolean;
  fail_on_http_error: boolean;
};

export type SetFieldType = "string" | "number" | "boolean" | "json";
export type SetField = { id: string; name: string; value: string; type: SetFieldType };
export type SetParams = {
  mode: "manual" | "json";
  fields: SetField[];
  json: string;
  keep_other_fields: boolean;
};

export type Condition = { id: string; left: string; operator: Operator; right: string };
export type ConditionGroup = { id: string; combinator: "and" | "or"; conditions: Condition[] };
export type IfParams = { combinator: "and" | "or"; groups: ConditionGroup[] };

export type SwitchRule = { id: string; label: string; operator: Operator; value: string };
export type SwitchParams = { value: string; rules: SwitchRule[]; fallback: "default" | "none" };

export type MergeMode = "append" | "combine_by_position" | "combine_by_key" | "choose_input";
export type MergeParams = {
  mode: MergeMode;
  match_field_1: string;
  match_field_2: string;
  choose: "input_1" | "input_2";
  clash: "prefer_input_1" | "prefer_input_2";
};

export type ParamsByType = {
  manual_trigger: ManualTriggerParams;
  http_request: HttpRequestParams;
  set: SetParams;
  if: IfParams;
  switch: SwitchParams;
  merge: MergeParams;
};

/** Typed view over stored parameters; defaults fill anything the stored object lacks. */
export function readParams<T extends NodeType>(
  defaults: JsonObject,
  stored: JsonObject,
): ParamsByType[T] {
  return { ...defaults, ...stored } as unknown as ParamsByType[T];
}

export function toJsonObject(params: object): JsonObject {
  return params as JsonObject;
}
