import { SAMPLE_TRIGGER_DATA } from "@/nodes/definitions";
import { DEFAULT_NODE_SETTINGS, type Workflow } from "@/types/workflow";

/**
 * MOCK DATA. Only used by mockApi.ts when no backend is configured.
 * Never merged with responses from the real API.
 */
export function createSeedWorkflows(): Workflow[] {
  return [
    {
      id: "wf_order_enrichment",
      name: "Order enrichment",
      updated_at: "2026-01-01T00:00:00.000Z",
      settings: { description: "Looks up the customer for an order and tags high-value orders.", on_error: "stop" },
      nodes: [
        {
          id: "trigger_1",
          type: "manual_trigger",
          name: "Manual Trigger",
          position: { x: 0, y: 160 },
          parameters: { test_data: SAMPLE_TRIGGER_DATA },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "http_1",
          type: "http_request",
          name: "Fetch customer profile",
          position: { x: 300, y: 160 },
          parameters: {
            method: "GET",
            url: "https://jsonplaceholder.typicode.com/users/1",
            auth_type: "none",
            auth_token: "",
            auth_username: "",
            auth_password: "",
            auth_header_name: "X-API-Key",
            auth_header_value: "",
            query: [{ id: "q1", key: "order", value: "{{nodes.trigger_1.output.order.id}}" }],
            headers: [],
            body_type: "none",
            body: "",
            body_fields: [],
            timeout_ms: 30000,
            response_format: "auto",
            include_headers: true,
            fail_on_http_error: true,
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "set_1",
          type: "set",
          name: "Build order summary",
          position: { x: 600, y: 160 },
          parameters: {
            mode: "manual",
            keep_other_fields: false,
            json: "{\n  \n}",
            fields: [
              { id: "f1", name: "customer_name", type: "string", value: "{{nodes.trigger_1.output.customer.name}}" },
              { id: "f2", name: "amount", type: "number", value: "{{nodes.trigger_1.output.order.amount}}" },
              { id: "f3", name: "company", type: "string", value: "{{nodes.http_1.output.body.company.name}}" },
            ],
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "if_1",
          type: "if",
          name: "High value order?",
          position: { x: 900, y: 160 },
          parameters: {
            combinator: "and",
            groups: [
              {
                id: "g1",
                combinator: "and",
                conditions: [{ id: "c1", left: "{{nodes.set_1.output.amount}}", operator: "gt", right: "1000" }],
              },
            ],
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "set_2",
          type: "set",
          name: "Tag as VIP",
          position: { x: 1200, y: 60 },
          parameters: {
            mode: "manual",
            keep_other_fields: true,
            json: "{\n  \n}",
            fields: [{ id: "f1", name: "tier", type: "string", value: "vip" }],
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "set_3",
          type: "set",
          name: "Tag as standard",
          position: { x: 1200, y: 280 },
          parameters: {
            mode: "manual",
            keep_other_fields: true,
            json: "{\n  \n}",
            fields: [{ id: "f1", name: "tier", type: "string", value: "standard" }],
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
        {
          id: "merge_1",
          type: "merge",
          name: "Merge",
          position: { x: 1500, y: 160 },
          parameters: {
            mode: "append",
            match_field_1: "id",
            match_field_2: "id",
            choose: "input_1",
            clash: "prefer_input_2",
          },
          settings: DEFAULT_NODE_SETTINGS,
        },
      ],
      edges: [
        { id: "e1", source: "trigger_1", target: "http_1", source_handle: "main", target_handle: "main" },
        { id: "e2", source: "http_1", target: "set_1", source_handle: "main", target_handle: "main" },
        { id: "e3", source: "set_1", target: "if_1", source_handle: "main", target_handle: "main" },
        { id: "e4", source: "if_1", target: "set_2", source_handle: "true", target_handle: "main" },
        { id: "e5", source: "if_1", target: "set_3", source_handle: "false", target_handle: "main" },
        { id: "e6", source: "set_2", target: "merge_1", source_handle: "main", target_handle: "input_1" },
        { id: "e7", source: "set_3", target: "merge_1", source_handle: "main", target_handle: "input_2" },
      ],
    },
  ];
}
