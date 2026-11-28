"use client";

import { Drawing, TOOLS, TOOL_MAP, ToolId } from "@/lib/drawings";
import { Icon, Popover } from "@/components/ui";

interface Props {
  tool: ToolId;
  setTool: (t: ToolId) => void;
  keepTool: boolean;
  setKeepTool: (v: boolean) => void;
  drawings: Drawing[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, p: Partial<Drawing>) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

const GROUPS = ["Pointer", "Lines", "Fibonacci", "Shapes", "Annotations", "Trade"] as const;

export default function DrawingToolbar({ tool, setTool, keepTool, setKeepTool, drawings, selectedId, onSelect, onUpdate, onDelete, onClearAll }: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-t border-line bg-panel p-1 md:w-9 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:border-r md:border-t-0 [scrollbar-width:none]"
    >
      {GROUPS.map((g, gi) => {
        const items = TOOLS.filter((t) => t.group === g);
        const activeInGroup = items.find((t) => t.id === tool);
        const shown = activeInGroup ?? items[0];
        if (g === "Pointer") {
          return items.map((t) => (
            <button
              key={t.id}
              title={t.label}
              aria-label={t.label}
              aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${tool === t.id ? "bg-accent/25 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
            >
              <Icon d={t.icon} />
            </button>
          ));
        }
        return (
          <div key={g} className="flex shrink-0 items-center gap-0.5 md:flex-col">
            {gi > 0 && <span className="mx-0.5 h-5 w-px bg-line md:mx-0 md:my-0.5 md:h-px md:w-5" />}
            <Popover
              width={220}
              title={g}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${activeInGroup ? "bg-accent/25 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
              trigger={() => <Icon d={shown.icon} />}
            >
              {(close) => (
                <div>
                  <div className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">{g}</div>
                  {items.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setTool(t.id);
                        close();
                      }}
                      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-panel2 ${tool === t.id ? "bg-panel2 text-accent" : ""}`}
                    >
                      <Icon d={t.icon} />
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          </div>
        );
      })}
      <span className="mx-0.5 h-5 w-px shrink-0 bg-line md:mx-0 md:my-0.5 md:h-px md:w-5" />
      <button
        title={keepTool ? "Keep drawing mode: ON" : "Keep drawing mode: OFF (tool returns to cursor after each drawing)"}
        aria-label="Toggle keep drawing mode"
        aria-pressed={keepTool}
        onClick={() => setKeepTool(!keepTool)}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${keepTool ? "bg-accent/25 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
      >
        <Icon d='<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 018 0v3"/>' />
      </button>
      <Popover
        width={300}
        title="Objects"
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded text-muted hover:bg-panel2 hover:text-fg"
        trigger={() => (
          <>
            <Icon d='<path d="M4 6h16M4 12h16M4 18h16"/>' />
            {drawings.length > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-accent px-1 text-[9px] font-bold text-white">{drawings.length}</span>}
          </>
        )}
      >
        {() => (
          <div>
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Drawn objects (manual)</span>
              <button className="text-[11px] text-down hover:underline disabled:opacity-40" disabled={!drawings.length} onClick={onClearAll}>
                Delete all
              </button>
            </div>
            {drawings.length === 0 && <div className="px-1 py-3 text-xs text-muted">No drawings on this symbol. Pick a tool and click on the chart.</div>}
            {drawings.map((d) => (
              <div key={d.id} className={`flex items-center gap-1 rounded px-1 py-1 text-xs ${d.id === selectedId ? "bg-panel2" : "hover:bg-panel2"}`}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                <button className="flex-1 truncate text-left" onClick={() => onSelect(d.id)}>
                  {TOOL_MAP[d.type]?.label}
                  {d.text ? ` — ${d.text}` : ""}
                </button>
                <button title={d.hidden ? "Show" : "Hide"} aria-label={d.hidden ? "Show drawing" : "Hide drawing"} className={`px-1 ${d.hidden ? "text-muted" : "text-fg"}`} onClick={() => onUpdate(d.id, { hidden: !d.hidden })}>
                  {d.hidden ? "◌" : "◉"}
                </button>
                <button title={d.locked ? "Unlock" : "Lock"} aria-label={d.locked ? "Unlock drawing" : "Lock drawing"} className={`px-1 ${d.locked ? "text-amber-400" : "text-muted"}`} onClick={() => onUpdate(d.id, { locked: !d.locked })}>
                  {d.locked ? "🔒" : "🔓"}
                </button>
                <button aria-label="Delete drawing" className="px-1 text-muted hover:text-down" onClick={() => onDelete(d.id)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </Popover>
    </div>
  );
}
