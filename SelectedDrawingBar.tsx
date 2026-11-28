"use client";

import { DRAWING_COLORS, Drawing, TOOL_MAP } from "@/lib/drawings";

export default function SelectedDrawingBar({
  d,
  onUpdate,
  onDelete,
  onClose,
  onAlert,
}: {
  d: Drawing;
  onUpdate: (p: Partial<Drawing>) => void;
  onDelete: () => void;
  onClose: () => void;
  onAlert?: () => void;
}) {
  const b = "flex h-7 items-center justify-center rounded px-2 text-xs hover:bg-line";
  return (
    <div className="absolute bottom-9 left-1/2 z-20 flex max-w-[96%] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-lg border border-line bg-panel/95 p-1 shadow-xl backdrop-blur [scrollbar-width:none] md:bottom-auto md:top-9">
      <span className="hidden shrink-0 px-1 text-[11px] text-muted sm:inline">{TOOL_MAP[d.type]?.label}</span>
      <div className="flex shrink-0 items-center gap-1 px-1">
        {DRAWING_COLORS.map((c) => (
          <button
            key={c}
            aria-label={`Colour ${c}`}
            onClick={() => onUpdate({ color: c })}
            className={`h-4 w-4 rounded-full border ${d.color === c ? "border-white" : "border-transparent"}`}
            style={{ background: c }}
          />
        ))}
      </div>
      <select
        aria-label="Line width"
        value={d.width}
        onChange={(e) => onUpdate({ width: Number(e.target.value) })}
        className="h-7 shrink-0 rounded bg-transparent px-1 text-xs outline-none hover:bg-line"
      >
        {[1, 1.6, 2.5, 4].map((w) => (
          <option key={w} value={w} className="bg-panel">
            {w}px
          </option>
        ))}
      </select>
      <button className={b} aria-pressed={!!d.dashed} onClick={() => onUpdate({ dashed: !d.dashed })} title="Dashed line">
        ┄
      </button>
      {d.type === "text" && (
        <button
          className={b}
          onClick={() => {
            const t = window.prompt("Edit text", d.text ?? "");
            if (t !== null) onUpdate({ text: t });
          }}
        >
          Edit
        </button>
      )}
      {onAlert && (
        <button className={b} onClick={onAlert} title="Create price alert at this line">
          🔔 Alert
        </button>
      )}
      <button className={b} onClick={() => onUpdate({ locked: !d.locked })} title={d.locked ? "Unlock" : "Lock"}>
        {d.locked ? "🔒" : "🔓"}
      </button>
      <button className={b} onClick={() => onUpdate({ hidden: true })} title="Hide (restore from Objects list)">
        Hide
      </button>
      <button className={`${b} text-down`} onClick={onDelete} title="Delete">
        Delete
      </button>
      <button className={b} onClick={onClose} aria-label="Deselect">
        ✕
      </button>
    </div>
  );
}
