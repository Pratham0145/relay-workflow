import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type MenuItem =
  | { kind: "item"; label: string; icon: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean }
  | { kind: "label"; label: string }
  | { kind: "separator" };

/** Right-click menu for canvas nodes and the empty canvas. */
export function NodeContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  // Keep the menu inside the viewport.
  const left = typeof window === "undefined" ? x : Math.min(x, window.innerWidth - 232);
  const top = typeof window === "undefined" ? y : Math.min(y, window.innerHeight - items.length * 30 - 16);

  return (
    <div
      ref={ref}
      role="menu"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      className="fixed z-30 w-56 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-overlay"
    >
      {items.map((item, index) => {
        if (item.kind === "separator") return <div key={index} role="separator" className="my-1 h-px bg-border" />;
        if (item.kind === "label") {
          return (
            <p key={index} className="px-2 pt-1.5 pb-1 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
              {item.label}
            </p>
          );
        }
        return (
          <button
            key={index}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
            className={cn(
              "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs outline-hidden hover:bg-accent focus-visible:bg-accent disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
              item.danger ? "text-destructive" : "text-foreground",
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
