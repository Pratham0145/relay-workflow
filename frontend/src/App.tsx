import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react'
import {
  ReactFlow, Background, Controls, MiniMap, addEdge, useEdgesState, useNodesState,
  Handle, Position, type Connection, type Node, type Edge
} from '@xyflow/react'
import { Play, Plus, Save, CheckCircle2, AlertCircle, Workflow as WorkflowIcon, Trash2, History, RefreshCw, ArrowLeft } from 'lucide-react'

const API = 'http://localhost:8000/api/v1'
type FlowNodeData = { label: string; parameters: Record<string, any>; nodeType: string }

const initialNodes: Node<FlowNodeData>[] = [
  { id: 'trigger-1', type: 'flowNode', position: { x: 100, y: 170 }, data: { label: 'Manual Trigger', nodeType: 'manual_trigger', parameters: {} } },
  { id: 'set-1', type: 'flowNode', position: { x: 390, y: 170 }, data: { label: 'Set', nodeType: 'set', parameters: { values: { message: 'Hello from Nodra' } } } }
]
const initialEdges: Edge[] = [{ id: 'e-trigger-set', source: 'trigger-1', target: 'set-1' }]

function FlowNode({ data, selected }: { data: FlowNodeData; selected?: boolean }) {
  return <div className={`flow-node ${selected ? 'selected' : ''}`}>
    <Handle type="target" position={Position.Left} />
    <div className="node-kicker">{data.nodeType.replaceAll('_', ' ')}</div>
    <strong>{data.label}</strong>
    {data.nodeType === 'if' ? <>
      <Handle id="true" type="source" position={Position.Right} style={{ top: '35%', background: '#4ade80' }} />
      <Handle id="false" type="source" position={Position.Right} style={{ top: '70%', background: '#fb7185' }} />
    </> : data.nodeType === 'switch' ? <>
      <Handle id="case_0" type="source" position={Position.Right} style={{ top: '30%' }} />
      <Handle id="default" type="source" position={Position.Right} style={{ top: '70%' }} />
    </> : <Handle type="source" position={Position.Right} />}
  </div>
}

const nodeTypes = { flowNode: FlowNode }

export default function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FlowNodeData>>(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [workflowName, setWorkflowName] = useState('My first workflow')
  const [workflowId, setWorkflowId] = useState('wf_' + Math.random().toString(36).slice(2, 9))
  const [message, setMessage] = useState('Ready')
  const [busy, setBusy] = useState(false)
  const [validation, setValidation] = useState<{valid: boolean; errors: string[] } | null>(null)
  const [execution, setExecution] = useState<any>(null)
  const [view, setView] = useState<'editor' | 'history'>('editor')
  const [historyItems, setHistoryItems] = useState<any[]>([])
  const [historyFilter, setHistoryFilter] = useState('all')
  const [historyBusy, setHistoryBusy] = useState(false)
  const [selectedExecution, setSelectedExecution] = useState<any>(null)
  const [editorTab, setEditorTab] = useState<'parameters' | 'input' | 'output' | 'settings'>('parameters')
  const [nodeTestBusy, setNodeTestBusy] = useState(false)

  const selectedNode = nodes.find(n => n.id === selectedId)
  const workflow = useMemo(() => ({
    id: workflowId,
    name: workflowName,
    nodes: nodes.map(n => ({
      id: n.id, type: n.data.nodeType, label: n.data.label,
      position: n.position, parameters: n.data.parameters
    })),
    edges: edges.map(e => ({
      id: e.id, source: e.source, target: e.target,
      sourceHandle: e.sourceHandle, targetHandle: e.targetHandle
    }))
  }), [workflowId, workflowName, nodes, edges])

  const onConnect = useCallback((connection: Connection) => {
    setEdges(eds => addEdge({ ...connection, id: 'e_' + crypto.randomUUID() }, eds))
  }, [setEdges])

  function addNode(type: string, label: string, parameters: Record<string, any> = {}) {
    const id = type + '_' + crypto.randomUUID().slice(0, 8)
    const newNode: Node<FlowNodeData> = {
      id, type: 'flowNode', position: { x: 160 + nodes.length * 35, y: 100 + nodes.length * 30 },
      data: { label, nodeType: type, parameters }
    }
    setNodes(ns => [...ns, newNode])
    setSelectedId(id)
  }

  function updateSelected(patch: Partial<FlowNodeData>) {
    if (!selectedId) return
    setNodes(ns => ns.map(n => n.id === selectedId ? { ...n, data: { ...n.data, ...patch } } : n))
  }

  async function validate() {
    setBusy(true)
    try {
      const response = await fetch(`${API}/workflows/validate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(workflow)
      })
      const result = await response.json()
      setValidation(result)
      setMessage(result.valid ? 'Workflow is valid' : 'Validation found issues')
    } catch {
      setMessage('API unavailable. Start the backend on port 8000.')
    } finally { setBusy(false) }
  }

  async function save() {
    setBusy(true)
    try {
      const response = await fetch(`${API}/workflows/${workflowId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(workflow)
      })
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result.detail ?? result))
      setMessage('Workflow saved')
      setValidation({ valid: true, errors: [] })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save workflow')
    } finally { setBusy(false) }
  }

  async function executeWorkflow() {
    setBusy(true)
    setExecution(null)
    try {
      // Save the current graph first so execution always runs the visible definition.
      const saveResponse = await fetch(`${API}/workflows/${workflowId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(workflow)
      })
      if (!saveResponse.ok) {
        const detail = await saveResponse.json()
        throw new Error(JSON.stringify(detail.detail ?? detail))
      }
      const response = await fetch(`${API}/workflows/${workflowId}/execute`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'editor' })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result.detail ?? result))
      setExecution(result)
      setMessage(`Execution ${result.status}: ${result.id}`)
      void loadHistory()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Execution failed')
    } finally { setBusy(false) }
  }

  async function loadHistory() {
    setHistoryBusy(true)
    try {
      const params = new URLSearchParams({ limit: '100' })
      if (historyFilter !== 'all') params.set('status', historyFilter)
      const response = await fetch(`${API}/executions?${params.toString()}`)
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result.detail ?? result))
      setHistoryItems(result.items ?? [])
      setMessage(`Loaded ${result.count ?? 0} executions`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load execution history')
    } finally {
      setHistoryBusy(false)
    }
  }

  async function inspectExecution(id: string) {
    try {
      const response = await fetch(`${API}/executions/${id}`)
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result.detail ?? result))
      setSelectedExecution(result)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load execution')
    }
  }

  async function loadLatest() {
    try {
      const response = await fetch(`${API}/workflows`)
      const items = await response.json()
      if (!items.length) { setMessage('No saved workflows yet'); return }
      const latest = items[items.length - 1]
      setWorkflowId(latest.id)
      setWorkflowName(latest.name)
      setNodes(latest.nodes.map((n: any) => ({
        id: n.id, type: 'flowNode', position: n.position,
        data: { label: n.label ?? n.type, nodeType: n.type, parameters: n.parameters ?? {} }
      })))
      setEdges(latest.edges)
      setMessage('Loaded saved workflow')
    } catch { setMessage('API unavailable') }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(workflow, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${workflowName.replace(/\s+/g, '-')}.json`; a.click()
    URL.revokeObjectURL(url)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault(); void save()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })


  const incomingNodeIds = selectedId ? edges.filter(e => e.target === selectedId).map(e => e.source) : []
  const selectedInputs = (execution?.node_outputs ?? {}) as Record<string, any>
  const selectedOutput = selectedId ? selectedInputs[selectedId] : null
  const currentInputData = incomingNodeIds.map(id => ({ id, label: nodes.find(n => n.id === id)?.data.label ?? id, data: selectedInputs[id] }))
  function setParameter(key: string, value: any) {
    if (!selectedNode) return
    key === '__label' ? updateSelected({ label: value }) : updateSelected({ parameters: { ...selectedNode.data.parameters, [key]: value } })
  }
  function acceptDrop(event: DragEvent<HTMLInputElement | HTMLTextAreaElement>, key: string) {
    event.preventDefault()
    const expression = event.dataTransfer.getData('text/plain')
    if (expression) setParameter(key, expression)
  }
  function renderDataTree(value: any, path: string, sourceId: string): any {
    if (value === null || value === undefined) return <div className="data-leaf muted">No output yet</div>
    if (typeof value !== 'object') return <div className="data-leaf" draggable onDragStart={e => e.dataTransfer.setData('text/plain', `{{nodes.${sourceId}.output.${path}}}`)}><span>{path.split('.').pop()}</span><code>{String(value).slice(0, 70)}</code></div>
    return Object.entries(value).map(([key, child]) => {
      const next = path ? `${path}.${key}` : key
      if (child && typeof child === 'object') return <details className="data-branch" key={next} open><summary>{key}{Array.isArray(child) ? ` [${child.length}]` : ''}</summary><div className="data-children">{renderDataTree(child, next, sourceId)}</div></details>
      return <div className="data-leaf" key={next} draggable onDragStart={e => e.dataTransfer.setData('text/plain', `{{nodes.${sourceId}.output.${next}}}`)}><span>{key}</span><code>{String(child)}</code></div>
    })
  }
  async function executeSelectedNode() {
    if (!selectedNode) return
    setNodeTestBusy(true)
    try {
      const saveResponse = await fetch(`${API}/workflows/${workflowId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(workflow) })
      if (!saveResponse.ok) throw new Error('Save workflow before testing node failed')
      const response = await fetch(`${API}/workflows/${workflowId}/execute-node/${selectedNode.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source: 'node-test' }) })
      const result = await response.json()
      if (!response.ok) throw new Error(JSON.stringify(result.detail ?? result))
      setExecution(result)
      setEditorTab('output')
      const targetStep = result.steps?.find((step: any) => step.node_id === selectedNode.id)
      setMessage(targetStep?.status === 'succeeded' ? `${selectedNode.data.label} tested successfully` : (targetStep?.error?.message ?? 'Node test completed'))
      void loadHistory()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Node test failed')
    } finally { setNodeTestBusy(false) }
  }
  const field = (label: string, key: string, value: any, placeholder = '') => <label className="editor-field" key={key}>
    <span>{label}</span>
    <input value={value ?? ''} placeholder={placeholder} onChange={e => setParameter(key, e.target.value)}
      onDragOver={e => e.preventDefault()} onDrop={e => acceptDrop(e, key)} />
    <small>Tip: drag a value from Input panel to this field</small>
  </label>
  const jsonField = (label: string, key: string, value: any) => <label className="editor-field" key={key}>
    <span>{label}</span>
    <textarea rows={7} value={JSON.stringify(value ?? {}, null, 2)} onChange={e => {
      try { setParameter(key, JSON.parse(e.target.value)) } catch { /* keep editing until valid JSON */ }
    }} onDragOver={e => e.preventDefault()} onDrop={e => acceptDrop(e, key)} />
    <small>JSON editor · supports expressions such as {"{{nodes.http_1.output.body}}"}</small>
  </label>

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><WorkflowIcon size={19}/></div><span>Nodra</span><span className="version">0.2.4</span></div>
      <input className="workflow-name" value={workflowName} onChange={e => setWorkflowName(e.target.value)} aria-label="Workflow name"/>
      <div className="top-actions">
        <button className="secondary" onClick={() => {
          if (view === 'editor') { setView('history'); void loadHistory() }
          else { setView('editor') }
        }}><History size={15}/> Executions</button>
        <button className="secondary" onClick={loadLatest}>Load saved</button>
        <button className="secondary" onClick={exportJson}>Export JSON</button>
        <button className="secondary" onClick={validate} disabled={busy}><CheckCircle2 size={15}/> Validate</button>
        <button className="secondary" onClick={executeWorkflow} disabled={busy}><Play size={15}/> Execute</button>
        <button className="primary" onClick={save} disabled={busy}><Save size={15}/> Save</button>
      </div>
    </header>

    {view === 'history' ? <div className="history-page">
      <div className="history-header">
        <div>
          <button className="secondary" onClick={() => setView('editor')}><ArrowLeft size={14}/> Back to editor</button>
          <h2>Execution history</h2>
          <p className="muted">Review workflow runs and inspect individual node results.</p>
        </div>
        <div className="history-controls">
          <select value={historyFilter} onChange={e => setHistoryFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="succeeded">Succeeded</option>
            <option value="failed">Failed</option>
          </select>
          <button className="secondary" disabled={historyBusy} onClick={loadHistory}><RefreshCw size={14}/> Refresh</button>
        </div>
      </div>
      <div className="history-layout">
        <section className="history-list">
          <div className="history-list-title">RECENT EXECUTIONS ({historyItems.length})</div>
          {historyItems.length === 0 ? <div className="history-empty">No executions found. Run a workflow from the editor first.</div> :
            historyItems.map(item => <button className={`history-item ${selectedExecution?.id === item.id ? 'active' : ''}`} key={item.id} onClick={() => void inspectExecution(item.id)}>
              <span className={`status-pill ${item.status}`}>{item.status}</span>
              <strong>{item.workflow_id}</strong>
              <small>{new Date(item.started_at).toLocaleString()}</small>
              <small>{item.steps?.length ?? 0} node steps · {item.id.slice(0, 12)}</small>
            </button>)}
        </section>
        <section className="history-detail">
          {!selectedExecution ? <div className="history-empty">Select an execution to inspect its node-by-node details.</div> : <>
            <div className="detail-heading">
              <div><h3>Execution details</h3><span className={`status-pill ${selectedExecution.status}`}>{selectedExecution.status}</span></div>
              <small>{selectedExecution.id}</small>
            </div>
            <div className="execution-meta">
              <span>Started: {selectedExecution.started_at ? new Date(selectedExecution.started_at).toLocaleString() : '—'}</span>
              <span>Finished: {selectedExecution.finished_at ? new Date(selectedExecution.finished_at).toLocaleString() : '—'}</span>
            </div>
            {selectedExecution.error ? <pre className="execution-error">{JSON.stringify(selectedExecution.error, null, 2)}</pre> : null}
            {(selectedExecution.steps ?? []).map((step: any, index: number) => <details className="history-step" key={`${step.node_id}-${index}`} open={index === 0}>
              <summary><strong>{step.node_type}</strong><span>{step.node_id}</span><span className={`status-pill ${step.status}`}>{step.status}</span></summary>
              <div className="io-grid">
                <div><label>INPUT</label><pre>{JSON.stringify(step.input ?? {}, null, 2)}</pre></div>
                <div><label>OUTPUT / ERROR</label><pre>{JSON.stringify(step.output ?? step.error ?? {}, null, 2)}</pre></div>
              </div>
            </details>)}
          </>}
        </section>
      </div>
    </div> : <div className="workspace">
      <aside className="sidebar">
        <div className="side-heading">NODE LIBRARY</div>
        <p className="muted small">Add a node to your workflow</p>
        {[
          ['manual_trigger', 'Manual Trigger', 'Starts a workflow manually'],
          ['http_request', 'HTTP Request', 'Call an external API'],
          ['if', 'IF Condition', 'Branch based on a condition'],
          ['switch', 'Switch', 'Route by matching a value'],
          ['merge', 'Merge', 'Combine incoming data'],
          ['set', 'Set', 'Create or modify data']
        ].map(([type, label, desc]) => <button className="node-option" key={type} onClick={() => addNode(type, label)}>
          <span className="node-symbol"><Plus size={16}/></span><span><strong>{label}</strong><small>{desc}</small></span>
        </button>)}
        <div className="sidebar-note"><strong>Nodra · Phase 2.4</strong><p>Node-specific editors, input/output mapping, drag-and-drop expressions and Test step.</p></div>
      </aside>

      <main className="canvas-area">
        <div className="canvas-toolbar"><span>WORKFLOW CANVAS</span><span className="muted">{nodes.length} nodes · {edges.length} connections</span></div>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange} onConnect={onConnect} onNodeClick={(_, node) => { setSelectedId(node.id); setEditorTab('parameters') }} onNodeDoubleClick={(_, node) => { setSelectedId(node.id); setEditorTab('parameters') }}
          onPaneClick={() => setSelectedId(null)} fitView>
          <Background gap={20} size={1} />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </main>

      <aside className={`inspector ${selectedNode ? 'node-editor-open' : ''}`}>
        {!selectedNode ? <div className="empty-inspector"><div className="editor-empty-icon">◇</div><strong>Node editor</strong><p>Select or double-click a node to open its editor.</p></div> : <>
          <div className="node-editor-heading">
            <div><div className="side-heading">NODE EDITOR</div><h3>{selectedNode.data.label}</h3><small>{selectedNode.data.nodeType.replaceAll('_', ' ')}</small></div>
            <button className="icon-button" title="Close editor" onClick={() => setSelectedId(null)}>×</button>
          </div>
          <div className="node-editor-tabs">
            {(['parameters','input','output','settings'] as const).map(tab => <button key={tab} className={editorTab === tab ? 'active' : ''} onClick={() => setEditorTab(tab)}>{tab}</button>)}
          </div>
          {editorTab === 'parameters' ? <div className="node-editor-scroll">
            {selectedNode.data.nodeType === 'manual_trigger' ? <div className="info-card"><strong>Manual Trigger</strong><p>Starts this workflow when you run it manually. Use Test step to send sample input through this node.</p></div> : null}
            {selectedNode.data.nodeType === 'http_request' ? <>
              <div className="editor-section-title">Request</div>
              <label className="editor-field"><span>Method</span><select value={selectedNode.data.parameters.method ?? 'GET'} onChange={e => setParameter('method', e.target.value)}>{['GET','POST','PUT','PATCH','DELETE','HEAD'].map(m => <option key={m}>{m}</option>)}</select></label>
              {field('URL','url',selectedNode.data.parameters.url,'https://api.example.com/users')}
              <div className="editor-section-title">Query parameters</div>{jsonField('Query parameters','query',selectedNode.data.parameters.query)}
              <div className="editor-section-title">Headers</div>{jsonField('Headers','headers',selectedNode.data.parameters.headers)}
              <div className="editor-section-title">Body (JSON)</div>{jsonField('Request body','body',selectedNode.data.parameters.body)}
              <label className="editor-field"><span>Timeout (seconds)</span><input type="number" min="1" max="60" value={selectedNode.data.parameters.timeout ?? 15} onChange={e => setParameter('timeout', Number(e.target.value))}/></label>
            </> : null}
            {selectedNode.data.nodeType === 'set' ? <>
              <div className="info-card"><strong>Edit Fields (Set)</strong><p>Create fields for downstream nodes. Use expressions to map data from earlier steps.</p></div>
              {jsonField('Fields to set','values',selectedNode.data.parameters.values)}
            </> : null}
            {selectedNode.data.nodeType === 'if' ? <>
              <div className="info-card"><strong>Conditions</strong><p>Choose a value, an operation and the value to compare against.</p></div>
              {field('Value 1','value',selectedNode.data.parameters.value,'{{nodes.previous.output.value}}')}
              <label className="editor-field"><span>Operation</span><select value={selectedNode.data.parameters.operator ?? 'equals'} onChange={e => setParameter('operator', e.target.value)}>{[['equals','Equals'],['not_equals','Does not equal'],['greater_than','Greater than'],['greater_or_equal','Greater than or equal'],['less_than','Less than'],['less_or_equal','Less than or equal'],['contains','Contains'],['is_empty','Is empty'],['is_not_empty','Is not empty']].map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label>
              {field('Value 2','compare_to',selectedNode.data.parameters.compare_to,'Compare value')}
              <div className="branch-hints"><span>● True output</span><span>● False output</span></div>
            </> : null}
            {selectedNode.data.nodeType === 'switch' ? <>
              {field('Value to check','value',selectedNode.data.parameters.value,'{{nodes.previous.output.status}}')}
              <div className="editor-section-title">Cases (JSON array)</div>{jsonField('Cases','cases',selectedNode.data.parameters.cases ?? [])}
              <div className="muted small">Connect case_0, case_1 and default handles on the node.</div>
            </> : null}
            {selectedNode.data.nodeType === 'merge' ? <label className="editor-field"><span>Mode</span><select value={selectedNode.data.parameters.mode ?? 'combine'} onChange={e => setParameter('mode', e.target.value)}><option value="combine">Combine inputs</option><option value="append">Append arrays</option><option value="first">Use first input</option></select></label> : null}
            <button className="danger delete-node" onClick={() => { setNodes(ns => ns.filter(n => n.id !== selectedId)); setEdges(es => es.filter(e => e.source !== selectedId && e.target !== selectedId)); setSelectedId(null) }}><Trash2 size={15}/> Delete node</button>
          </div> : null}
          {editorTab === 'input' ? <div className="node-editor-scroll">
            <div className="info-card"><strong>Input data</strong><p>Drag any field into a parameter. Data appears after you execute the workflow or test upstream nodes.</p></div>
            {currentInputData.length === 0 ? <div className="history-empty">No connected previous node.</div> : currentInputData.map(source => <section className="input-source" key={source.id}><div className="input-source-title">{source.label}<small>{source.id}</small></div>{source.data ? renderDataTree(source.data,'',source.id) : <p className="muted small">No output available yet. Execute upstream nodes first.</p>}</section>)}
            {Object.entries(selectedInputs).filter(([id]) => !incomingNodeIds.includes(id)).map(([id,data]) => <details className="input-source" key={id}><summary>Execution data · {id}</summary>{renderDataTree(data,'',id)}</details>)}
          </div> : null}
          {editorTab === 'output' ? <div className="node-editor-scroll">
            <div className="info-card"><strong>Node output</strong><p>Latest result produced by this node.</p></div>
            {selectedOutput ? <pre className="node-json-output">{JSON.stringify(selectedOutput,null,2)}</pre> : <div className="history-empty">No output yet. Click Test step to execute this node.</div>}
            {execution?.steps?.filter((step: any) => step.node_id === selectedId).map((step: any, i: number) => <div className="info-card" key={i}><strong>{step.status}</strong>{step.error ? <pre>{JSON.stringify(step.error,null,2)}</pre> : null}</div>)}
          </div> : null}
          {editorTab === 'settings' ? <div className="node-editor-scroll">
            {field('Node name','__label',selectedNode.data.label)}
            <div className="editor-field"><span>Node ID</span><code>{selectedNode.id}</code></div>
            <div className="editor-field"><span>Node type</span><code>{selectedNode.data.nodeType}</code></div>
            <button className="danger" onClick={() => { setNodes(ns => ns.filter(n => n.id !== selectedId)); setEdges(es => es.filter(e => e.source !== selectedId && e.target !== selectedId)); setSelectedId(null) }}><Trash2 size={15}/> Delete node</button>
          </div> : null}
          <div className="node-editor-footer">
            <button className="secondary" onClick={executeSelectedNode} disabled={nodeTestBusy || busy}><Play size={14}/>{nodeTestBusy ? 'Testing…' : 'Test step'}</button>
            <button className="primary" onClick={() => { void save(); setMessage('Node parameters updated') }}><Save size={14}/> Save</button>
          </div>
        </>}
        <div className="status-line"><span className="status-dot"/><span>{message}</span></div>
      </aside>
    </div>}
  </div>
}
