from abc import ABC, abstractmethod
from typing import Any

class BaseNode(ABC):
    node_type: str = "base"
    version: int = 1

    @abstractmethod
    async def execute(
        self,
        inputs: dict[str, Any],
        parameters: dict[str, Any],
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Execute a node and return JSON-serializable output."""
        raise NotImplementedError
