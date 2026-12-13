import type { DragEvent } from "react";

/** Drag payload types. Custom MIME types keep field drags apart from text selections. */
export const FIELD_MIME = "application/x-nodra-expression";
export const NODE_MIME = "application/x-nodra-node";

/** Starts dragging a data field; the payload is the ready-to-insert expression. */
export function startFieldDrag(event: DragEvent, expression: string, label: string): void {
  event.dataTransfer.setData(FIELD_MIME, expression);
  event.dataTransfer.setData("text/plain", expression);
  event.dataTransfer.effectAllowed = "copy";

  const ghost = document.createElement("div");
  ghost.textContent = label;
  ghost.className = "nodra-drag-ghost";
  document.body.appendChild(ghost);
  event.dataTransfer.setDragImage(ghost, 12, 14);
  window.setTimeout(() => ghost.remove(), 0);
}

export function isFieldDrag(event: DragEvent): boolean {
  return event.dataTransfer.types.includes(FIELD_MIME);
}

export function readFieldDrop(event: DragEvent): string | null {
  const expression = event.dataTransfer.getData(FIELD_MIME);
  return expression === "" ? null : expression;
}
