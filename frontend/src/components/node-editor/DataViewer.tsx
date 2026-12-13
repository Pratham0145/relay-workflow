import { Copy, Search } from "lucide-react";
import { toast } from "sonner";

import { Btn, Segmented } from "@/components/common/controls";
import { copyText } from "@/lib/format";
import type { JsonValue } from "@/types/workflow";

import { DataTable } from "./DataTable";
import { DataTree } from "./DataTree";

export type DataView = "schema" | "table" | "json";

const VIEWS = [
  { value: "schema", label: "Schema" },
  { value: "table", label: "Table" },
  { value: "json", label: "JSON" },
] as const;

/** View switcher + search + copy, shared by the INPUT and OUTPUT panels. */
export function DataToolbar({
  panel,
  view,
  onViewChange,
  search,
  onSearchChange,
  copyValue,
}: {
  panel: string;
  view: DataView;
  onViewChange: (view: DataView) => void;
  search: string;
  onSearchChange: (search: string) => void;
  /** Data copied by the copy button; omit to hide it. */
  copyValue?: JsonValue;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      <Segmented ariaLabel={`${panel} view`} value={view} onChange={onViewChange} options={VIEWS} />
      <label className="relative min-w-24 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          aria-label={`Search ${panel.toLowerCase()} data`}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search"
          className="h-7 w-full rounded-md border border-border bg-field pr-2 pl-7 text-xs outline-hidden placeholder:text-muted-foreground/70 focus-visible:border-primary"
        />
      </label>
      {copyValue !== undefined ? (
        <Btn
          size="icon"
          variant="ghost"
          aria-label={`Copy ${panel.toLowerCase()} as JSON`}
          title="Copy as JSON"
          onClick={async () => {
            if (await copyText(JSON.stringify(copyValue, null, 2))) toast.success(`${panel} copied`);
            else toast.error("Copy is blocked in this browser");
          }}
        >
          <Copy />
        </Btn>
      ) : null}
    </div>
  );
}

export function DataViewer({
  data,
  root,
  view,
  search,
}: {
  data: JsonValue;
  root: string | null;
  view: DataView;
  search: string;
}) {
  if (view === "table") return <DataTable data={data} root={root} search={search} />;
  return <DataTree data={data} root={root} search={search} mode={view} />;
}
