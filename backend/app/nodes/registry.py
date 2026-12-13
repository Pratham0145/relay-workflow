from app.nodes.base import BaseNode

class NodeRegistry:
    def __init__(self) -> None:
        self._nodes: dict[str, BaseNode] = {}

    def register(self, node: BaseNode) -> None:
        if node.node_type in self._nodes:
            raise ValueError(f"Node already registered: {node.node_type}")
        self._nodes[node.node_type] = node

    def get(self, node_type: str) -> BaseNode:
        try:
            return self._nodes[node_type]
        except KeyError:
            raise ValueError(f"Unknown node type: {node_type}") from None

    def types(self) -> list[str]:
        return sorted(self._nodes.keys())
