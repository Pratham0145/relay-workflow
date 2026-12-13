import { ChevronDown, ChevronRight, Copy, GripVertical } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { startFieldDrag } from "@/lib/dnd";
import { buildExpression, buildPath, type PathSegment } from "@/lib/expressions";
import { copyText, previewValue, typeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDragStore } from "@/store/dragStore";
import type { JsonValue } from "@/types/workflow";

type TreeProps = {
  data: JsonValue;
  /** Expression root such as `nodes.http_1.output`; null makes the tree read-only. */
  root: string | null;
  search: string;
  /** "json" shows values, "schema" shows field types and one sample array item. */
  mode: "json" | "schema";
};

const VALUE_COLOR: Record<ReturnType<typeof typeOf>, string> = {
  string: "text-success",
  number: "text-node-flow",
  boolean: "text-node-data",
  null: "text-muted-foreground",
  array: "text-muted-foreground",
  object: "text-muted-foreground",
};

const TYPE_GLYPH: Record<ReturnType<typeof typeOf>, string> = {
  string: "Aa",
  number: "#",
  boolean: "T/F",
  null: "∅",
  array: "[ ]",
  object: "{ }",
};

function matches(key: string, value: JsonValue, query: string): boolean {
  if (key.toLowerCase().includes(query)) return true;
  if (value !== null && typeof value === "object") {
    return Array.isArray(value)
      ? value.some((item, index) => matches(String(index), item, query))
      : Object.entries(value).some(([childKey, child]) => matches(childKey, child, query));
  }
  return String(value).toLowerCase().includes(query);
}

function children(value: JsonValue, mode: TreeProps["mode"]): [PathSegment, JsonValue][] {
  if (Array.isArray(value)) {
    const items = value.map((item, index): [PathSegment, JsonValue] => [index, item]);
    return mode === "schema" ? items.slice(0, 1) : items;
  }
  if (value !== null && typeof value === "object") return Object.entries(value);
  return [];
}

function Row({
  name,
  value,
  path,
  depth,
  root,
  query,
  mode,
}: {
  name: PathSegment;
  value: JsonValue;
  path: PathSegment[];
  depth: number;
  root: string | null;
  query: string;
  mode: TreeProps["mode"];
}) {
  const [open, setOpen] = useState(depth < 2);
  const setDragging = useDragStore((state) => state.setDragging);
  const type = typeOf(value);
  const container = type === "object" || type === "array";
  const items = children(value, mode).filter(([key, child]) => query === "" || matches(String(key), child, query));
  const expanded = container && (open || query !== "");
  const label = typeof name === "number" ? `[${name}]` : name;
  const summary = Array.isArray(value)
    ? `${value.length} item${value.length === 1 ? "" : "s"}`
    : `${container && value !== null ? Object.keys(value).length : 0} field${container && value !== null && Object.keys(value).length === 1 ? "" : "s"}`;

  return (
    <li>
      <div
        className="group flex min-h-6 items-center gap-1 rounded-sm pr-1 hover:bg-accent/50"
        style={{ paddingLeft: depth * 14 + 2 }}
      >
        {container ? (
          <button
            type="button"
            aria-label={expanded ? `Collapse ${label}` : `Expand ${label}`}
            aria-expanded={expanded}
            onClick={() => setOpen(!open)}
            className="grid size-4 shrink-0 place-items-center rounded-sm text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          >
            {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
          </button>
        ) : (
          <span className="size-4 shrink-0" />
        )}

        <span
          draggable={root !== null}
          data-field-path={buildPath(path)}
          title={root !== null ? "Drag into a parameter to map this field" : undefined}
          onDragStart={(event) => {
            if (root === null) return;
            startFieldDrag(event, buildExpression(root, path), buildPath(path) || label);
            setDragging(true);
          }}
          onDragEnd={() => setDragging(false)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-sm border border-border bg-secondary px-1.5 py-px font-mono text-[11.5px] text-foreground",
            root !== null && "cursor-grab hover:border-primary active:cursor-grabbing",
          )}
        >
          {root !== null ? <GripVertical className="-ml-1 size-3 text-muted-foreground" /> : null}
          {mode === "schema" ? <span className="text-[9.5px] text-muted-foreground">{TYPE_GLYPH[type]}</span> : null}
          {label}
        </span>

        <span className={cn("min-w-0 flex-1 truncate font-mono text-[11.5px]", container ? "text-muted-foreground" : VALUE_COLOR[type])}>
          {container ? summary : mode === "schema" ? <span className="text-muted-foreground">{type} · {previewValue(value)}</span> : JSON.stringify(value)}
        </span>

        <button
          type="button"
          aria-label={`Copy value of ${label}`}
          onClick={async () => {
            const copied = await copyText(typeof value === "string" ? value : JSON.stringify(value, null, 2));
            if (copied) toast.success("Value copied");
            else toast.error("Copy is blocked in this browser");
          }}
          className="grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground outline-hidden hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <Copy className="size-3" />
        </button>
      </div>

      {expanded && items.length > 0 ? (
        <ul>
          {items.map(([key, child]) => (
            <Row key={String(key)} name={key} value={child} path={[...path, key]} depth={depth + 1} root={root} query={query} mode={mode} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** Collapsible JSON / schema tree. Every key can be dragged into a parameter. */
export function DataTree({ data, root, search, mode }: TreeProps) {
  const query = search.trim().toLowerCase();
  const items = children(data, mode).filter(([key, child]) => query === "" || matches(String(key), child, query));

  if (data === null || typeof data !== "object") {
    return <p className="px-2 py-1 font-mono text-xs text-foreground">{JSON.stringify(data)}</p>;
  }
  if (items.length === 0) {
    return <p className="px-2 py-3 text-xs text-muted-foreground">{query === "" ? "No fields" : `Nothing matches "${search}"`}</p>;
  }
  return (
    <ul className="py-1">
      {items.map(([key, child]) => (
        <Row key={String(key)} name={key} value={child} path={[key]} depth={0} root={root} query={query} mode={mode} />
      ))}
    </ul>
  );
}
