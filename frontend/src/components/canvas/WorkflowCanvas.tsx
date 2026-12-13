import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";
import { CopyPlus, Maximize2, Play, PlayCircle, Plus, Power, Settings2, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState, type DragEvent } from "react";

import { Btn } from "@/components/common/controls";
import { NODE_MIME } from "@/lib/dnd";
import { getDefinition, isNodeType, NODE_TYPES } from "@/nodes/definitions";
import { useWorkflowStore, type FlowNode } from "@/store/workflowStore";

import { NodeContextMenu, type MenuItem } from "./NodeContextMenu";
import { WorkflowNode } from "./WorkflowNode";

const nodeTypes: NodeTypes = { nodra: WorkflowNode };

/** `auto` places new nodes next to the last one instead of at the pointer. */
type MenuState = { x: number; y: number; nodeId: string | null; auto: boolean };

function Canvas() {
  const nodes = useWorkflowStore((state) => state.nodes);
  const edges = useWorkflowStore((state) => state.edges);
  const runs = useWorkflowStore((state) => state.runs);
  const runningIds = useWorkflowStore((state) => state.runningIds);
  const store = useWorkflowStore.getState;
  const flow = useReactFlow<FlowNode>();
  const [menu, setMenu] = useState<MenuState | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  // Colour each connection by what happened on it in the latest run.
  const styledEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => {
        const run = runs[edge.source];
        const carried = run?.status === "success" && (run.branch === null || run.branch === (edge.sourceHandle ?? "main"));
        const active = runningIds.includes(edge.source) && runningIds.includes(edge.target);
        return {
          ...edge,
          animated: active,
          className: active ? "edge-running" : carried ? "edge-success" : run?.status === "error" ? "edge-error" : "",
        };
      }),
    [edges, runs, runningIds],
  );

  const addAt = (type: FlowNode["data"]["type"], clientX: number, clientY: number) => {
    const position = flow.screenToFlowPosition({ x: clientX, y: clientY });
    store().addNode(type, { x: Math.round(position.x - 112), y: Math.round(position.y - 30) });
  };

  const onDrop = (event: DragEvent) => {
    const type = event.dataTransfer.getData(NODE_MIME);
    if (!isNodeType(type)) return;
    event.preventDefault();
    addAt(type, event.clientX, event.clientY);
  };

  const menuItems = (state: MenuState): MenuItem[] => {
    const node = state.nodeId === null ? undefined : nodes.find((item) => item.id === state.nodeId);
    if (node) {
      const { id } = node;
      return [
        { kind: "item", label: "Open", icon: <Settings2 />, onSelect: () => store().openEditor(id) },
        { kind: "item", label: "Execute step", icon: <Play />, onSelect: () => void store().executeNode(id), disabled: store().executing },
        { kind: "separator" },
        { kind: "item", label: "Duplicate", icon: <CopyPlus />, onSelect: () => store().duplicateNode(id) },
        {
          kind: "item",
          label: node.data.settings.disabled ? "Enable" : "Disable",
          icon: <Power />,
          onSelect: () => store().updateNode(id, { settings: { ...node.data.settings, disabled: !node.data.settings.disabled } }),
        },
        { kind: "separator" },
        { kind: "item", label: "Delete", icon: <Trash2 />, danger: true, onSelect: () => store().deleteNode(id) },
      ];
    }
    return [
      { kind: "label", label: "Add node" },
      ...NODE_TYPES.map((type): MenuItem => {
        const definition = getDefinition(type);
        const Icon = definition.icon;
        return { kind: "item", label: definition.label, icon: <Icon />, onSelect: () => (state.auto ? void store().addNode(type) : addAt(type, state.x, state.y)) };
      }),
      { kind: "separator" },
      { kind: "item", label: "Execute workflow", icon: <PlayCircle />, onSelect: () => void store().executeWorkflow(), disabled: store().executing },
      { kind: "item", label: "Fit view", icon: <Maximize2 />, onSelect: () => void flow.fitView({ padding: 0.2, duration: 200 }) },
    ];
  };

  return (
    <div className="relative h-full w-full" data-testid="workflow-canvas">
      <ReactFlow<FlowNode>
        nodes={nodes}
        edges={styledEdges}
        nodeTypes={nodeTypes}
        colorMode="light"
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={1.75}
        deleteKeyCode={["Backspace", "Delete"]}
        onNodesChange={store().onNodesChange}
        onEdgesChange={store().onEdgesChange}
        onConnect={store().connect}
        isValidConnection={(connection) => store().canConnect(connection)}
        onNodeDoubleClick={(_event, node) => store().openEditor(node.id)}
        onNodeContextMenu={(event, node) => {
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, nodeId: node.id, auto: false });
        }}
        onPaneContextMenu={(event) => {
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, nodeId: null, auto: false });
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes(NODE_MIME)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={onDrop}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          className="max-sm:hidden"
          nodeStrokeWidth={0}
          nodeBorderRadius={6}
          nodeColor={(node) => {
            const status = runs[node.id]?.status;
            if (status === "success") return "var(--success)";
            if (status === "error") return "var(--destructive)";
            return getDefinition((node as FlowNode).data.type).color;
          }}
        />
        <Panel position="top-right">
          <Btn
            aria-label="Add node"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setMenu({ x: rect.right - 224, y: rect.bottom + 6, nodeId: null, auto: true });
            }}
          >
            <Plus />
            Add node
          </Btn>
        </Panel>
      </ReactFlow>

      {nodes.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p className="max-w-xs text-center text-xs text-muted-foreground">
            The canvas is empty. Drag a node from the library, or right-click here to add one.
          </p>
        </div>
      ) : null}

      {menu ? <NodeContextMenu x={menu.x} y={menu.y} items={menuItems(menu)} onClose={closeMenu} /> : null}
    </div>
  );
}

/** Interactive workflow canvas (React Flow). */
export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}
