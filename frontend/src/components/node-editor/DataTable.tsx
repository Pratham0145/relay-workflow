import { toast } from "sonner";

import { startFieldDrag } from "@/lib/dnd";
import { buildExpression, buildPath, type PathSegment } from "@/lib/expressions";
import { copyText } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDragStore } from "@/store/dragStore";
import type { JsonValue } from "@/types/workflow";

const VALUE_COLUMN = "value";

function cellText(value: JsonValue | undefined): string {
  if (value === undefined) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** Tabular view: one row per array item (or a single row for an object). */
export function DataTable({ data, root, search }: { data: JsonValue; root: string | null; search: string }) {
  const setDragging = useDragStore((state) => state.setDragging);
  const isList = Array.isArray(data);
  const rows: JsonValue[] = isList ? data : [data];
  const columns: string[] = [];
  for (const row of rows) {
    const keys = row !== null && typeof row === "object" && !Array.isArray(row) ? Object.keys(row) : [VALUE_COLUMN];
    for (const key of keys) if (!columns.includes(key)) columns.push(key);
  }

  const read = (row: JsonValue, column: string): JsonValue | undefined =>
    row !== null && typeof row === "object" && !Array.isArray(row) ? row[column] : column === VALUE_COLUMN ? row : undefined;
  const pathFor = (index: number, row: JsonValue, column: string): PathSegment[] => {
    const isObject = row !== null && typeof row === "object" && !Array.isArray(row);
    return [...(isList ? [index] : []), ...(isObject ? [column] : [])];
  };

  const query = search.trim().toLowerCase();
  const visible = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => query === "" || columns.some((c) => c.toLowerCase().includes(query) || cellText(read(row, c)).toLowerCase().includes(query)));

  if (rows.length === 0) return <p className="px-2 py-3 text-xs text-muted-foreground">The list is empty</p>;
  if (visible.length === 0) return <p className="px-2 py-3 text-xs text-muted-foreground">Nothing matches "{search}"</p>;

  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-max min-w-full border-collapse font-mono text-[11.5px]">
        <thead>
          <tr>
            {isList ? <th className="border-b border-border px-2 py-1.5 text-left font-medium text-muted-foreground">#</th> : null}
            {columns.map((column) => (
              <th key={column} className="border-b border-l border-border px-2 py-1.5 text-left font-medium text-foreground first:border-l-0">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map(({ row, index }) => (
            <tr key={index} className="hover:bg-accent/40">
              {isList ? <td className="border-b border-border px-2 py-1 text-muted-foreground">{index}</td> : null}
              {columns.map((column) => {
                const value = read(row, column);
                const path = pathFor(index, row, column);
                return (
                  <td
                    key={column}
                    draggable={root !== null && value !== undefined}
                    title={value === undefined ? undefined : root !== null ? "Drag to map · click to copy" : "Click to copy"}
                    onDragStart={(event) => {
                      if (root === null) return;
                      startFieldDrag(event, buildExpression(root, path), buildPath(path) || column);
                      setDragging(true);
                    }}
                    onDragEnd={() => setDragging(false)}
                    onClick={async () => {
                      if (value === undefined) return;
                      if (await copyText(cellText(value))) toast.success("Value copied");
                    }}
                    className={cn(
                      "max-w-64 truncate border-b border-l border-border px-2 py-1 text-foreground first:border-l-0",
                      value !== undefined && "cursor-pointer",
                      root !== null && value !== undefined && "cursor-grab active:cursor-grabbing",
                    )}
                  >
                    {cellText(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
