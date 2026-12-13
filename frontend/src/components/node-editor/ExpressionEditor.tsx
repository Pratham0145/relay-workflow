import { createContext, useContext, useRef, useState, type DragEvent } from "react";

import { isFieldDrag, readFieldDrop } from "@/lib/dnd";
import {
  hasExpression,
  resolveTemplate,
  tokenizeTemplate,
  validateTemplate,
  type ExpressionContext,
} from "@/lib/expressions";
import { cn } from "@/lib/utils";
import { useDragStore } from "@/store/dragStore";

const EMPTY_CONTEXT: ExpressionContext = { trigger_data: null, nodes: {} };

/** Execution data expressions are previewed against; provided by the node editor. */
export const ExpressionDataContext = createContext<ExpressionContext>(EMPTY_CONTEXT);

type Mode = "fixed" | "expression";

type Props = {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  multiline?: boolean;
  /** Font used in fixed mode for code-like values. */
  mono?: boolean;
};

const TEXT_METRICS = "px-2 py-1.5 font-mono text-xs leading-5 whitespace-pre-wrap wrap-anywhere";

function previewText(value: unknown): string {
  const text = typeof value === "string" ? (value === "" ? '""' : value) : JSON.stringify(value);
  return text.length > 240 ? `${text.slice(0, 240)}…` : text;
}

/**
 * Parameter input with a Fixed / Expression toggle. Accepts fields dragged from
 * the INPUT panel, highlights `{{ }}` and previews the resolved value.
 */
export function ExpressionEditor({ value, onChange, ariaLabel, placeholder, multiline = false, mono = false }: Props) {
  const context = useContext(ExpressionDataContext);
  const dragging = useDragStore((state) => state.dragging);
  const setDragging = useDragStore((state) => state.setDragging);
  const [preferred, setPreferred] = useState<Mode | null>(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);

  const containsExpression = hasExpression(value);
  const mode: Mode = containsExpression ? "expression" : (preferred ?? "fixed");
  const syntaxError = mode === "expression" ? validateTemplate(value) : null;
  const resolution = mode === "expression" && value.trim() !== "" && !syntaxError ? resolveTemplate(value, context) : null;

  const insert = (expression: string) => {
    const element = inputRef.current;
    const focused = element !== null && document.activeElement === element;
    const start = focused ? (element.selectionStart ?? value.length) : value.length;
    const end = focused ? (element.selectionEnd ?? value.length) : value.length;
    onChange(value.slice(0, start) + expression + value.slice(end));
    setPreferred("expression");
  };

  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      if (isFieldDrag(event)) setOver(true);
    },
    onDragOver: (event: DragEvent) => {
      if (!isFieldDrag(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setOver(true);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (event: DragEvent) => {
      const expression = readFieldDrop(event);
      if (expression === null) return;
      event.preventDefault();
      setOver(false);
      setDragging(false);
      insert(expression);
    },
  };

  const switchTo = (next: Mode) => {
    if (next === "fixed" && containsExpression) {
      // A fixed value cannot contain {{ }}: keep the resolved result when there is one.
      if (resolution?.ok) onChange(typeof resolution.value === "string" ? resolution.value : JSON.stringify(resolution.value));
      else return;
    }
    setPreferred(next);
  };
  const fixedBlocked = containsExpression && !resolution?.ok;

  return (
    <div
      data-drop-target={ariaLabel}
      {...dropHandlers}
      className={cn(
        "rounded-md border bg-field transition-colors focus-within:border-primary",
        mode === "expression" ? "border-expr/40" : "border-border",
        dragging && "border-dashed border-primary/70",
        over && "border-solid border-primary bg-primary/10 ring-2 ring-primary/40",
        syntaxError && "border-destructive",
      )}
    >
      <div className="flex items-start">
        <div className="min-w-0 flex-1">
          {mode === "expression" ? (
            <div className="grid grid-cols-[minmax(0,1fr)]">
              <pre aria-hidden className={cn(TEXT_METRICS, "pointer-events-none col-start-1 row-start-1 m-0 text-foreground")}>
                {tokenizeTemplate(value).map((token, index) =>
                  token.expression ? (
                    <span key={index} className="rounded-xs bg-expr/15 text-expr">
                      {token.text}
                    </span>
                  ) : (
                    <span key={index}>{token.text}</span>
                  ),
                )}
                {"\u200b"}
              </pre>
              <textarea
                ref={(element) => {
                  inputRef.current = element;
                }}
                aria-label={ariaLabel}
                value={value}
                rows={1}
                spellCheck={false}
                placeholder={placeholder ?? "{{nodes.node_id.output.field}}"}
                onChange={(event) => onChange(multiline ? event.target.value : event.target.value.replace(/\n/g, ""))}
                onKeyDown={(event) => {
                  if (!multiline && event.key === "Enter") event.preventDefault();
                }}
                className={cn(
                  TEXT_METRICS,
                  "col-start-1 row-start-1 block w-full resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-hidden placeholder:text-muted-foreground/60",
                )}
              />
            </div>
          ) : multiline ? (
            <textarea
              ref={(element) => {
                inputRef.current = element;
              }}
              aria-label={ariaLabel}
              value={value}
              rows={4}
              spellCheck={false}
              placeholder={placeholder}
              onChange={(event) => onChange(event.target.value)}
              className="block w-full resize-y bg-transparent px-2 py-1.5 font-mono text-xs leading-5 outline-hidden placeholder:text-muted-foreground/60"
            />
          ) : (
            <input
              ref={(element) => {
                inputRef.current = element;
              }}
              aria-label={ariaLabel}
              value={value}
              spellCheck={false}
              placeholder={placeholder}
              onChange={(event) => onChange(event.target.value)}
              className={cn("block h-8 w-full bg-transparent px-2 text-[13px] outline-hidden placeholder:text-muted-foreground/60", mono && "font-mono text-xs")}
            />
          )}
        </div>

        <div role="group" aria-label={`${ariaLabel} mode`} className="m-1 flex shrink-0 rounded-[5px] border border-border bg-background p-px text-[10.5px] font-medium">
          <button
            type="button"
            aria-pressed={mode === "fixed"}
            disabled={fixedBlocked}
            title={fixedBlocked ? "Remove the expression to switch to a fixed value" : "Fixed value"}
            onClick={() => switchTo("fixed")}
            className={cn(
              "rounded-sm px-1.5 py-0.5 outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40",
              mode === "fixed" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Fixed
          </button>
          <button
            type="button"
            aria-pressed={mode === "expression"}
            title="Expression"
            onClick={() => switchTo("expression")}
            className={cn(
              "rounded-sm px-1.5 py-0.5 outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
              mode === "expression" ? "bg-expr/20 text-expr" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Expression
          </button>
        </div>
      </div>

      {mode === "expression" && (syntaxError || resolution) ? (
        <div
          data-testid="expression-preview"
          className={cn(
            "flex gap-1.5 border-t border-border/70 px-2 py-1 font-mono text-[11px] leading-4",
            syntaxError ? "text-destructive" : resolution && !resolution.ok ? "text-warning" : "text-muted-foreground",
          )}
        >
          <span className="shrink-0 select-none">=</span>
          <span className="min-w-0 break-words">
            {syntaxError ??
              (resolution?.ok
                ? resolution.missing
                  ? "undefined (field not found in the current data)"
                  : <span className="text-foreground">{previewText(resolution.value)}</span>
                : resolution?.error)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
