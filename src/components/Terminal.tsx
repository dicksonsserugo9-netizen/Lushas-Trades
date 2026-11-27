"use client";

import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LayoutMode, newChart, useApp, useWorkspace } from "@/components/providers";
import ChartPanel from "@/components/chart/ChartPanel";
import { AccountInfo, MarketWatch, Navigator, TradePanel } from "@/components/panels";
import Toolbox from "@/components/Toolbox";
import { Icon, Popover } from "@/components/ui";

function useMediaQuery(q: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(q);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(q).matches,
    () => false,
  );
}

function Splitter({ dir, onDelta }: { dir: "v" | "h"; onDelta: (start: number, delta: number) => void }) {
  const [drag, setDrag] = useState(false);
  const startRef = useRef(0);
  return (
    <div
      role="separator"
      aria-orientation={dir === "v" ? "vertical" : "horizontal"}
      tabIndex={0}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        startRef.current = dir === "v" ? e.clientX : e.clientY;
        setDrag(true);
        onDelta(0, NaN); // signal start (captures initial size)
      }}
      onPointerMove={(e) => {
        if (!drag) return;
        onDelta(startRef.current, (dir === "v" ? e.clientX : e.clientY) - startRef.current);
      }}
      onPointerUp={() => setDrag(false)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 40 : 10;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") onDelta(0, -step);
        if (e.key === "ArrowRight" || e.key === "ArrowDown") onDelta(0, step);
      }}
      className={`splitter shrink-0 ${drag ? "dragging" : ""} ${dir === "v" ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize"}`}
    />
  );
}

const LAYOUTS: { id: LayoutMode; label: string; icon: string; cap: number }[] = [
  { id: "single", label: "Single chart", icon: '<rect x="4" y="4" width="16" height="16" rx="1"/>', cap: 1 },
  { id: "cols", label: "Two charts side by side", icon: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16"/>', cap: 2 },
  { id: "rows", label: "Two charts stacked", icon: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 12h16"/>', cap: 2 },
  { id: "grid", label: "Four charts (2×2)", icon: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>', cap: 4 },
];

interface SavedLayout {
  name: string;
  layout: LayoutMode;
  charts: ReturnType<typeof newChart>[];
}
const LAYOUT_KEY = "lushas.layouts.v1";

function ChartArea({ mobile }: { mobile: boolean }) {
  const { ws, update } = useWorkspace();
  const { toast } = useApp();
  const [saved, setSaved] = useState<SavedLayout[]>([]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSaved(JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "[]"));
    } catch {
      setSaved([]);
    }
  }, []);
  const persist = (s: SavedLayout[]) => {
    setSaved(s);
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(s));
  };

  const mode: LayoutMode = mobile ? "single" : ws.layout;
  const cap = LAYOUTS.find((l) => l.id === mode)!.cap;
  const active = ws.charts.find((c) => c.id === ws.activeChart) ?? ws.charts[0];
  const visible = mode === "single" ? [active] : ws.charts.slice(0, cap);

  const setLayout = (m: LayoutMode) => {
    update((w) => {
      const capNew = LAYOUTS.find((l) => l.id === m)!.cap;
      const charts = [...w.charts];
      const base = charts.find((c) => c.id === w.activeChart) ?? charts[0];
      const alt = ["EURUSD", "XAUUSD", "ETHUSD", "US30"].filter((s) => s !== base.symbol);
      while (charts.length < capNew) charts.push(newChart(alt[(charts.length - 1) % alt.length], base.tf));
      return { ...w, layout: m, charts };
    });
  };

  const addChart = () =>
    update((w) => {
      if (w.charts.length >= 4) return w;
      const base = w.charts.find((c) => c.id === w.activeChart) ?? w.charts[0];
      const c = newChart(base.symbol, base.tf);
      return { ...w, charts: [...w.charts, c], activeChart: c.id, layout: w.layout === "single" && !mobile ? "cols" : w.layout };
    });

  const closeChart = (id: string) =>
    update((w) => {
      if (w.charts.length <= 1) return w;
      const charts = w.charts.filter((c) => c.id !== id);
      return { ...w, charts, activeChart: w.activeChart === id ? charts[0].id : w.activeChart };
    });

  const gridCls =
    mode === "single" ? "grid-cols-1 grid-rows-1" : mode === "cols" ? "grid-cols-2 grid-rows-1" : mode === "rows" ? "grid-cols-1 grid-rows-2" : "grid-cols-2 grid-rows-2";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-panel px-1.5 [scrollbar-width:none]">
        {!mobile &&
          LAYOUTS.map((l) => (
            <button
              key={l.id}
              title={l.label}
              aria-label={l.label}
              aria-pressed={ws.layout === l.id}
              onClick={() => setLayout(l.id)}
              className={`flex h-6 w-7 shrink-0 items-center justify-center rounded ${ws.layout === l.id ? "bg-accent/20 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
            >
              <Icon d={l.icon} size={15} />
            </button>
          ))}
        <span className="mx-1 h-4 w-px shrink-0 bg-line" />
        {ws.charts.map((c) => (
          <button
            key={c.id}
            onClick={() => update((w) => ({ ...w, activeChart: c.id }))}
            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[11px] ${c.id === ws.activeChart ? "bg-accent/15 font-bold text-accent" : "text-muted hover:bg-panel2"}`}
          >
            {c.symbol} {c.tf}
          </button>
        ))}
        {ws.charts.length < 4 && (
          <button onClick={addChart} className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold text-accent hover:bg-panel2" title="Open another chart window (max 4)">
            ＋ Chart
          </button>
        )}
        <div className="ml-auto flex shrink-0 items-center">
          <Popover
            width={260}
            align="right"
            title="Saved layouts"
            className="rounded px-2 py-0.5 text-[11px] font-medium text-muted hover:bg-panel2 hover:text-fg"
            trigger={() => <>Layouts ▾</>}
          >
            {(close) => (
              <div>
                <button
                  className="mb-2 w-full rounded bg-accent px-2 py-1.5 text-xs font-semibold text-white"
                  onClick={() => {
                    const name = window.prompt("Layout name");
                    if (!name?.trim()) return;
                    persist([...saved.filter((s) => s.name !== name.trim()), { name: name.trim(), layout: ws.layout, charts: ws.charts }]);
                    toast(`Layout “${name.trim()}” saved locally`, "success");
                  }}
                >
                  Save current layout
                </button>
                {saved.length === 0 && <div className="p-1 text-xs text-muted">No saved layouts.</div>}
                {saved.map((s) => (
                  <div key={s.name} className="flex items-center gap-1 rounded px-1 py-1 hover:bg-panel2">
                    <button
                      className="flex-1 truncate text-left text-xs"
                      onClick={() => {
                        update((w) => ({ ...w, layout: s.layout, charts: s.charts, activeChart: s.charts[0].id }));
                        close();
                      }}
                    >
                      {s.name} <span className="text-muted">({s.charts.length})</span>
                    </button>
                    <button aria-label={`Delete layout ${s.name}`} className="px-1 text-muted hover:text-down" onClick={() => persist(saved.filter((x) => x.name !== s.name))}>
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  className="mt-2 w-full rounded border border-line px-2 py-1 text-xs text-muted hover:bg-panel2"
                  onClick={() => {
                    if (window.confirm("Reset workspace panels and charts to defaults? (Drawings are kept.)")) {
                      const c = newChart();
                      update((w) => ({ ...w, charts: [c], activeChart: c.id, layout: "single", panels: { left: 330, right: 300, bottom: 230 } }));
                      close();
                    }
                  }}
                >
                  Reset workspace
                </button>
              </div>
            )}
          </Popover>
        </div>
      </div>
      <div className={`grid min-h-0 flex-1 gap-px bg-line ${gridCls}`}>
        {visible.map((c) => (
          <div key={c.id} className="min-h-0 min-w-0 bg-panel">
            <ChartPanel
              chart={c}
              active={c.id === ws.activeChart}
              onActivate={() => ws.activeChart !== c.id && update((w) => ({ ...w, activeChart: c.id }))}
              onClose={ws.charts.length > 1 ? () => closeChart(c.id) : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

type MobileTab = "watch" | "chart" | "trade" | "tools";

export default function Terminal() {
  const desktop = useMediaQuery("(min-width: 1024px)");
  const { ws, update } = useWorkspace();
  const [tab, setTab] = useState<MobileTab>("chart");

  // Drag helpers keep the size at drag start in refs
  const base = useRef({ left: 0, right: 0, bottom: 0 });
  const mk = (key: "left" | "right" | "bottom", sign: 1 | -1, min: number, max: number) => (start: number, delta: number) => {
    if (Number.isNaN(delta)) {
      base.current = { ...ws.panels };
      return;
    }
    const origin = start === 0 ? ws.panels[key] : base.current[key];
    const v = Math.max(min, Math.min(max, origin + sign * delta));
    update((w) => ({ ...w, panels: { ...w.panels, [key]: v } }));
  };

  if (!desktop) {
    const tabs: { id: MobileTab; label: string }[] = [
      { id: "watch", label: "Watch" },
      { id: "chart", label: "Chart" },
      { id: "trade", label: "Trade" },
      { id: "tools", label: "Toolbox" },
    ];
    let body: ReactNode;
    if (tab === "watch")
      body = (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-[3]">
            <MarketWatch onPicked={() => setTab("chart")} />
          </div>
          <div className="min-h-0 flex-[2] border-t border-line">
            <Navigator />
          </div>
        </div>
      );
    else if (tab === "chart") body = <ChartArea mobile />;
    else if (tab === "trade")
      body = (
        <div className="h-full overflow-auto">
          <AccountInfo />
          <TradePanel />
        </div>
      );
    else body = <Toolbox />;
    return (
      <div className="flex h-full flex-col">
        <div role="tablist" className="flex h-9 shrink-0 border-b border-line bg-panel">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 text-xs font-semibold ${tab === t.id ? "border-b-2 border-accent text-accent" : "text-muted"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1">{body}</div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0">
      <aside style={{ width: ws.panels.left }} className="flex min-h-0 shrink-0 flex-col bg-panel">
        <div className="min-h-0 flex-[3]">
          <MarketWatch />
        </div>
        <div className="min-h-0 flex-[2] border-t border-line">
          <Navigator />
        </div>
      </aside>
      <Splitter dir="v" onDelta={mk("left", 1, 240, 560)} />
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1">
          <ChartArea mobile={false} />
        </div>
        <Splitter dir="h" onDelta={mk("bottom", -1, 120, 520)} />
        <div style={{ height: ws.panels.bottom }} className="shrink-0">
          <Toolbox />
        </div>
      </section>
      <Splitter dir="v" onDelta={mk("right", -1, 260, 480)} />
      <aside style={{ width: ws.panels.right }} className="min-h-0 shrink-0 overflow-auto bg-panel">
        <AccountInfo />
        <TradePanel />
      </aside>
    </div>
  );
}
