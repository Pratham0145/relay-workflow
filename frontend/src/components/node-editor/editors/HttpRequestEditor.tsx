import { CollapsibleSection, Field, SelectInput, TextInput, ToggleRow } from "@/components/common/controls";

import { ExpressionEditor } from "../ExpressionEditor";
import { KeyValueRows } from "./KeyValueRows";
import { useNodeParams, type NodeEditorProps } from "./types";

const METHODS = (["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] as const).map((value) => ({ value, label: value }));

const AUTH_TYPES = [
  { value: "none", label: "None" },
  { value: "bearer", label: "Bearer token" },
  { value: "basic", label: "Basic auth" },
  { value: "header", label: "Header (API key)" },
] as const;

const BODY_TYPES = [
  { value: "none", label: "No body" },
  { value: "json", label: "JSON" },
  { value: "form", label: "Form URL-encoded" },
  { value: "text", label: "Raw text" },
] as const;

const RESPONSE_FORMATS = [
  { value: "auto", label: "Auto-detect" },
  { value: "json", label: "JSON" },
  { value: "text", label: "Text" },
] as const;

export function HttpRequestEditor(props: NodeEditorProps) {
  const [params, patch] = useNodeParams("http_request", props);
  const bodyAllowed = params.method !== "GET" && params.method !== "HEAD";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
        <Field label="Method">
          <SelectInput ariaLabel="Method" value={params.method} onChange={(method) => patch({ method })} options={METHODS} />
        </Field>
        <Field label="URL">
          <ExpressionEditor ariaLabel="URL" value={params.url} placeholder="https://api.example.com/items" onChange={(url) => patch({ url })} />
        </Field>
      </div>

      <Field label="Authentication">
        <SelectInput ariaLabel="Authentication" value={params.auth_type} onChange={(auth_type) => patch({ auth_type })} options={AUTH_TYPES} />
      </Field>
      {params.auth_type === "bearer" ? (
        <Field label="Token">
          <ExpressionEditor ariaLabel="Bearer token" value={params.auth_token} placeholder="Token" onChange={(auth_token) => patch({ auth_token })} />
        </Field>
      ) : null}
      {params.auth_type === "basic" ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Username">
            <ExpressionEditor ariaLabel="Username" value={params.auth_username} onChange={(auth_username) => patch({ auth_username })} />
          </Field>
          <Field label="Password">
            <ExpressionEditor ariaLabel="Password" value={params.auth_password} onChange={(auth_password) => patch({ auth_password })} />
          </Field>
        </div>
      ) : null}
      {params.auth_type === "header" ? (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
          <Field label="Header name">
            <TextInput aria-label="Auth header name" value={params.auth_header_name} onChange={(event) => patch({ auth_header_name: event.target.value })} />
          </Field>
          <Field label="Header value">
            <ExpressionEditor ariaLabel="Auth header value" value={params.auth_header_value} onChange={(auth_header_value) => patch({ auth_header_value })} />
          </Field>
        </div>
      ) : null}

      <Field label="Query parameters">
        <KeyValueRows label="Query parameter" keyPlaceholder="Name" rows={params.query} onChange={(query) => patch({ query })} />
      </Field>

      <Field label="Headers">
        <KeyValueRows label="Header" keyPlaceholder="Header name" rows={params.headers} onChange={(headers) => patch({ headers })} />
      </Field>

      <Field label="Body content type" {...(bodyAllowed ? {} : { description: `${params.method} requests are sent without a body.` })}>
        <SelectInput ariaLabel="Body content type" value={params.body_type} onChange={(body_type) => patch({ body_type })} options={BODY_TYPES} />
      </Field>
      {bodyAllowed && (params.body_type === "json" || params.body_type === "text") ? (
        <Field label="Body">
          <ExpressionEditor
            ariaLabel="Body"
            multiline
            value={params.body}
            placeholder={params.body_type === "json" ? '{\n  "name": "value"\n}' : "Request body"}
            onChange={(body) => patch({ body })}
          />
        </Field>
      ) : null}
      {bodyAllowed && params.body_type === "form" ? (
        <Field label="Form fields">
          <KeyValueRows label="Form field" keyPlaceholder="Name" rows={params.body_fields} onChange={(body_fields) => patch({ body_fields })} />
        </Field>
      ) : null}

      <CollapsibleSection title="Options">
        <Field label="Timeout (ms)" description="The request fails if no response arrives in time.">
          <TextInput
            aria-label="Timeout in milliseconds"
            type="number"
            min={1}
            value={params.timeout_ms}
            onChange={(event) => patch({ timeout_ms: Number(event.target.value) })}
          />
        </Field>
        <Field label="Response format">
          <SelectInput ariaLabel="Response format" value={params.response_format} onChange={(response_format) => patch({ response_format })} options={RESPONSE_FORMATS} />
        </Field>
        <ToggleRow label="Include response headers" description="Adds a headers object to the output." checked={params.include_headers} onChange={(include_headers) => patch({ include_headers })} />
        <ToggleRow label="Fail on 4xx / 5xx" description="Treat error status codes as a failed step." checked={params.fail_on_http_error} onChange={(fail_on_http_error) => patch({ fail_on_http_error })} />
      </CollapsibleSection>
    </div>
  );
}
