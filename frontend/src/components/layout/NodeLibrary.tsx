import { ChevronDown, ChevronRight, Search, Sparkles } from "lucide-react";
import { useState } from "react";

import { NODE_MIME } from "@/lib/dnd";
import { cn } from "@/lib/utils";
import { CATEGORIES, NODE_DEFINITIONS, type CategoryId } from "@/nodes/definitions";
import { useWorkflowStore } from "@/store/workflowStore";

const ALL_NODES = Object.values(NODE_DEFINITIONS);

/** Left sidebar: searchable node library. Drag a node onto the canvas or click to add it. */
export function NodeLibrary({ open, onClose }: { open: boolean; onClose: () => void }) {
  const addNode = useWorkflowStore((state) => state.addNode);
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<CategoryId[]>([]);
  const query = search.trim().toLowerCase();

  return (
    <aside
      aria-label="Node library"
      className={cn(
        "z-20 w-60 shrink-0 flex-col border-r border-border bg-panel md:static md:flex",
        open ? "absolute inset-y-0 left-0 flex shadow-overlay" : "hidden",
      )}
    >
      <div className="border-b border-border p-2.5">
        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            aria-label="Search nodes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search nodes"
            className="h-8 w-full rounded-md border border-border bg-field pr-2 pl-7 text-[13px] outline-hidden placeholder:text-muted-foreground/70 focus-visible:border-primary"
          />
        </label>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-1.5">
        {CATEGORIES.map((category) => {
          const items = ALL_NODES.filter(
            (node) =>
              node.category === category.id &&
              (query === "" || node.label.toLowerCase().includes(query) || node.description.toLowerCase().includes(query)),
          );
          if (query !== "" && items.length === 0) return null;
          const isOpen = query !== "" || !collapsed.includes(category.id);
          return (
            <section key={category.id} className="mb-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setCollapsed(isOpen ? [...collapsed, category.id] : collapsed.filter((id) => id !== category.id))}
                className="flex w-full items-center gap-1 rounded-sm px-1.5 py-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase outline-hidden hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
              >
                {isOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                {category.label}
                <span className="ml-auto font-normal">{items.length}</span>
              </button>
              {isOpen ? (
                items.length > 0 ? (
                  <ul className="space-y-0.5">
                    {items.map((node) => {
                      const Icon = node.icon;
                      return (
                        <li key={node.type}>
                          <button
                            type="button"
                            draggable
                            title="Drag onto the canvas, or click to add"
                            onDragStart={(event) => {
                              event.dataTransfer.setData(NODE_MIME, node.type);
                              event.dataTransfer.effectAllowed = "copy";
                            }}
                            onClick={() => {
                              addNode(node.type);
                              onClose();
                            }}
                            className="flex w-full cursor-grab items-center gap-2.5 rounded-md border border-transparent px-1.5 py-1.5 text-left outline-hidden hover:border-border hover:bg-accent/50 focus-visible:ring-1 focus-visible:ring-ring active:cursor-grabbing"
                          >
                            <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", node.accent)}>
                              <Icon className="size-3.5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-medium text-foreground">{node.label}</span>
                              <span className="block truncate text-[11px] text-muted-foreground">{node.description}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="flex items-start gap-2 px-1.5 py-1.5 text-[11px] text-muted-foreground">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-node-ai" />
                    {category.emptyHint ?? "No nodes in this category yet."}
                  </p>
                )
              ) : null}
            </section>
          );
        })}
        {query !== "" && !ALL_NODES.some((node) => node.label.toLowerCase().includes(query) || node.description.toLowerCase().includes(query)) ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">No nodes match "{search}"</p>
        ) : null}
      </div>
    </aside>
  );
}
