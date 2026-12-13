# Nodra Phase 2.2 — Advanced execution

## Added
- Product rename from FlowForge to Nodra (working name)
- HTTP Request node (GET/POST/PUT/PATCH/DELETE/HEAD)
- IF node with True/False routes
- Switch node with case/default routes
- Merge node (combine/first/append)
- Safe dotted-path expression resolver using `{{...}}` (no Python eval)
- Branch-aware topological executor and skipped-step reporting
- Execution node outputs exposed through `nodes.<node_id>.output`
- Expanded node palette and IF/Switch output handles
- Basic tests for IF and Switch routing

## Configuration examples

### HTTP Request
```json
{
  "method": "GET",
  "url": "https://httpbin.org/get",
  "timeout": 15,
  "headers": {},
  "query": {}
}
```

### IF
```json
{
  "value": "{{trigger_data.score}}",
  "operator": "greater_than",
  "compare_to": 5
}
```
Connect the IF node's `true` handle to the true branch and `false` handle to the false branch.

Operators: `equals`, `not_equals`, `greater_than`, `greater_or_equal`, `less_than`, `less_or_equal`, `contains`, `is_empty`, `is_not_empty`.

### Switch
```json
{
  "value": "{{trigger_data.plan}}",
  "cases": [
    {"value": "gold"},
    {"value": "silver"}
  ]
}
```
Connect `case_0`, `case_1`, etc. to matching paths and `default` to the fallback path.

### Merge
```json
{"mode": "combine"}
```
Modes: `combine`, `first`, `append`.

## Expression examples
- `{{trigger_data.customer_id}}`
- `{{nodes.http_1.output.status_code}}`
- `Customer {{trigger_data.name}}`

Expressions are path lookups, not Python. No arbitrary code is evaluated.

## Run
Install the new backend dependency:
```cmd
cd /d E:\Nodra\nodra-phase2.2\backend
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Frontend:
```cmd
cd /d E:\Nodra\nodra-phase2.2\frontend
npm install
npm run dev
```

## Important limitations
- Execution is still synchronous and uses local JSON-file persistence.
- IF and Switch are sequential branch routers; loops and parallel scheduling are not implemented.
- Merge combines outputs from upstream nodes that actually ran; it does not yet implement sophisticated wait policies for parallel branches.
- HTTP redirects are disabled. This version has a basic private-IP/localhost guard, but production requires DNS-aware SSRF protection, network egress restrictions, credential redaction, rate limits and strict timeouts.
- Do not expose this development server to the public internet.
