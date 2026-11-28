"use client";

import { useEffect, useState } from "react";
import { ChartState, ChartType, useApp, useWorkspace } from "@/components/providers";
import { CATEGORIES, INSTRUMENTS } from "@/lib/instruments";
import { TIMEFRAMES, TIMEZONES, Timeframe } from "@/lib/timeframes";
import { SMC_FEATURES } from "@/lib/smc";
import { newIndicator } from "@/lib/indicators";
import { Icon, Popover, StatusPill, Toggle } from "@/components/ui";

const TYPES: { id: ChartType; label: string }[] = [
  { id: "candles", label: "Candlesticks" },
  { id: "bars", label: "Bars" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "heikin", label: "Heikin Ashi" },
];

const QUICK_TF: Timeframe[] = ["M1", "M5", "M15", "H1", "H4", "D1"];

interface Template {
  name: string;
  type: ChartType;
  indicators: ChartState["indicators"];
  smc: ChartState["smc"];
}
const TPL_KEY = "lushas.chartTemplates.v1";

const btn =
  "inline-flex h-7 shrink-0 items-center gap-1 rounded px-2 text-xs font-medium text-fg hover:bg-panel2 active:bg-line";

export default function ChartToolbar({
  chart,
  onChange,
  onOpenIndicators,
  onFullscreen,
  isFull,
  onClose,
  source,
  loading,
}: {
  chart: ChartState;
  onChange: (p: Partial<ChartState>) => void;
  onOpenIndicators: () => void;
  onFullscreen: () => void;
  isFull: boolean;
  onClose?: () => void;
  source: "LIVE" | "DEMO";
  loading: boolean;
}) {
  const { ws, update } = useWorkspace();
  const { toast, log } = useApp();
  const [q, setQ] = useState("");
  const [templates, setTemplates] = useState<Template[]>([]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTemplates(JSON.parse(localStorage.getItem(TPL_KEY) ?? "[]"));
    } catch {
      setTemplates([]);
    }
  }, []);
  const saveTemplates = (t: Template[]) => {
    setTemplates(t);
    localStorage.setItem(TPL_KEY, JSON.stringify(t));
  };
  const app = ws.appearance;
  const setApp = (p: Partial<typeof app>) => update((w) => ({ ...w, appearance: { ...w.appearance, ...p } }));

  return (
    <div className="flex h-9 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line bg-panel px-1 [scrollbar-width:none]">
      <Popover
        width={300}
        title="Change symbol"
        className={`${btn} font-mono font-bold`}
        trigger={() => (
          <>
            {chart.symbol}
            <span className="text-muted">▾</span>
          </>
        )}
      >
        {(close) => (
          <div>
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search symbol…"
              className="mb-2 w-full rounded border border-line bg-bg px-2 py-1.5 text-xs outline-none focus:border-accent"
            />
            {CATEGORIES.map((c) => {
              const list = INSTRUMENTS.filter(
                (i) => i.category === c && (i.symbol.toLowerCase().includes(q.toLowerCase()) || i.description.toLowerCase().includes(q.toLowerCase())),
              );
              if (!list.length) return null;
              return (
                <div key={c} className="mb-1">
                  <div className="px-1 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">{c}</div>
                  {list.map((i) => (
                    <button
                      key={i.symbol}
                      onClick={() => {
                        onChange({ symbol: i.symbol });
                        setQ("");
                        close();
                      }}
                      className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-panel2 ${i.symbol === chart.symbol ? "bg-panel2" : ""}`}
                    >
                      <span className="font-mono font-semibold">{i.symbol}</span>
                      <span className="truncate pl-2 text-muted">{i.description}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </Popover>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-line" />
      <div className="hidden items-center md:flex">
        {QUICK_TF.map((t) => (
          <button
            key={t}
            onClick={() => onChange({ tf: t })}
            className={`h-7 shrink-0 rounded px-1.5 font-mono text-xs ${chart.tf === t ? "bg-accent/20 font-bold text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <select
        aria-label="Timeframe"
        value={chart.tf}
        onChange={(e) => onChange({ tf: e.target.value as Timeframe })}
        className="h-7 shrink-0 rounded border-0 bg-transparent px-1 font-mono text-xs text-fg outline-none hover:bg-panel2"
      >
        {TIMEFRAMES.map((t) => (
          <option key={t} value={t} className="bg-panel">
            {t}
          </option>
        ))}
      </select>
      <span className="mx-0.5 h-4 w-px shrink-0 bg-line" />
      <select
        aria-label="Chart type"
        value={chart.type}
        onChange={(e) => onChange({ type: e.target.value as ChartType })}
        className="h-7 shrink-0 rounded border-0 bg-transparent px-1 text-xs text-fg outline-none hover:bg-panel2"
      >
        {TYPES.map((t) => (
          <option key={t.id} value={t.id} className="bg-panel">
            {t.label}
          </option>
        ))}
      </select>

      <button className={btn} onClick={onOpenIndicators} title="Indicators">
        <Icon d='<path d="M3 17l5-6 4 3 8-9"/>' />
        <span className="hidden sm:inline">Indicators</span>
        {chart.indicators.length > 0 && <span className="rounded bg-accent/20 px-1 text-[10px] text-accent">{chart.indicators.length}</span>}
      </button>

      <Popover
        width={290}
        title="Smart Money Concepts"
        className={btn}
        trigger={() => (
          <>
            <Icon d='<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>' />
            <span className="hidden sm:inline">SMC</span>
            {Object.values(chart.smc).some(Boolean) && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
          </>
        )}
      >
        {() => (
          <div>
            <div className="mb-1 rounded bg-amber-400/10 px-2 py-1.5 text-[11px] text-amber-400">
              Auto-detected heuristics (dashed, tagged “auto”). Analytical aids only — not trade signals.
            </div>
            {(["Structure", "Zones", "Liquidity", "Levels"] as const).map((g) => (
              <div key={g}>
                <div className="px-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted">{g}</div>
                {SMC_FEATURES.filter((f) => f.group === g).map((f) => (
                  <Toggle key={f.key} label={f.label} checked={chart.smc[f.key]} onChange={(v) => onChange({ smc: { ...chart.smc, [f.key]: v } })} />
                ))}
              </div>
            ))}
            <div className="mt-2 flex gap-2">
              <button
                className="flex-1 rounded border border-line px-2 py-1 text-xs hover:bg-panel2"
                onClick={() => onChange({ smc: Object.fromEntries(SMC_FEATURES.map((f) => [f.key, true])) as ChartState["smc"] })}
              >
                All on
              </button>
              <button
                className="flex-1 rounded border border-line px-2 py-1 text-xs hover:bg-panel2"
                onClick={() => onChange({ smc: Object.fromEntries(SMC_FEATURES.map((f) => [f.key, false])) as ChartState["smc"] })}
              >
                All off
              </button>
            </div>
          </div>
        )}
      </Popover>

      <Popover
        width={250}
        title="Chart templates"
        className={btn}
        trigger={() => (
          <>
            <Icon d='<path d="M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z"/>' />
            <span className="hidden lg:inline">Templates</span>
          </>
        )}
      >
        {(close) => (
          <div>
            <button
              className="mb-2 w-full rounded bg-accent px-2 py-1.5 text-xs font-semibold text-white"
              onClick={() => {
                const name = window.prompt("Template name");
                if (!name?.trim()) return;
                saveTemplates([...templates.filter((t) => t.name !== name.trim()), { name: name.trim(), type: chart.type, indicators: chart.indicators, smc: chart.smc }]);
                toast(`Template “${name.trim()}” saved locally`, "success");
              }}
            >
              Save current as template
            </button>
            {templates.length === 0 && <div className="px-1 py-2 text-xs text-muted">No templates yet.</div>}
            {templates.map((t) => (
              <div key={t.name} className="flex items-center gap-1 rounded px-1 py-1 hover:bg-panel2">
                <button
                  className="flex-1 truncate text-left text-xs"
                  onClick={() => {
                    onChange({ type: t.type, indicators: t.indicators.map((i) => ({ ...newIndicator(i.type), params: i.params, colors: i.colors, visible: i.visible })), smc: t.smc });
                    log(`Applied chart template “${t.name}”`);
                    close();
                  }}
                >
                  {t.name}
                  <span className="ml-1 text-muted">({t.indicators.length} ind.)</span>
                </button>
                <button aria-label={`Delete template ${t.name}`} className="px-1 text-muted hover:text-down" onClick={() => saveTemplates(templates.filter((x) => x.name !== t.name))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </Popover>

      <Popover
        width={260}
        title="Chart appearance"
        className={btn}
        trigger={() => (
          <>
            <Icon d='<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>' />
            <span className="hidden lg:inline">Style</span>
          </>
        )}
      >
        {() => (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span>Up candle</span>
              <input aria-label="Up colour" type="color" value={app.up} onChange={(e) => setApp({ up: e.target.value })} className="h-6 w-10 cursor-pointer rounded border border-line bg-transparent" />
            </div>
            <div className="flex items-center justify-between">
              <span>Down candle</span>
              <input aria-label="Down colour" type="color" value={app.down} onChange={(e) => setApp({ down: e.target.value })} className="h-6 w-10 cursor-pointer rounded border border-line bg-transparent" />
            </div>
            <div className="flex items-center justify-between">
              <span>Background</span>
              <span className="flex items-center gap-1">
                <input aria-label="Background colour" type="color" value={app.bg || (ws.theme === "dark" ? "#0b0e13" : "#ffffff")} onChange={(e) => setApp({ bg: e.target.value })} className="h-6 w-10 cursor-pointer rounded border border-line bg-transparent" />
                <button className="rounded border border-line px-1.5 py-0.5 hover:bg-panel2" onClick={() => setApp({ bg: "" })}>
                  Reset
                </button>
              </span>
            </div>
            <Toggle label="Grid" checked={app.grid} onChange={(v) => setApp({ grid: v })} />
            <Toggle label="Volume" checked={app.showVolume} onChange={(v) => setApp({ showVolume: v })} />
            <Toggle label="Last price line" checked={app.priceLine} onChange={(v) => setApp({ priceLine: v })} />
            <label className="flex items-center justify-between gap-2">
              <span>Timezone</span>
              <select value={app.timezone} onChange={(e) => setApp({ timezone: e.target.value })} className="rounded border border-line bg-bg px-1 py-1 text-xs">
                {TIMEZONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </Popover>

      <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
        {loading && <span className="animate-pulse text-[10px] text-muted">loading…</span>}
        <span className="hidden sm:inline">{source === "LIVE" ? <StatusPill kind="live">LIVE DATA</StatusPill> : <StatusPill kind="demo">DEMO DATA</StatusPill>}</span>
        <button className={btn} onClick={onFullscreen} title={isFull ? "Exit full screen" : "Full screen"} aria-label="Toggle full screen">
          <Icon d={isFull ? '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/>' : '<path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/>'} />
        </button>
        {onClose && (
          <button className={btn} onClick={onClose} title="Close chart window" aria-label="Close chart window">
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
