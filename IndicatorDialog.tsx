"use client";

import { useEffect, useState } from "react";
import { INDICATORS, INDICATOR_MAP, IndicatorGroup, IndicatorInstance, indicatorLabel, newIndicator } from "@/lib/indicators";
import { Modal } from "@/components/ui";

const GROUPS: IndicatorGroup[] = ["Trend", "Momentum", "Volatility", "Volume"];
const TPL_KEY = "lushas.indicatorTemplates.v1";

interface Tpl {
  name: string;
  items: IndicatorInstance[];
}

export default function IndicatorDialog({
  indicators,
  onChange,
  onClose,
}: {
  indicators: IndicatorInstance[];
  onChange: (i: IndicatorInstance[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"add" | "active" | "templates">(indicators.length ? "active" : "add");
  const [editId, setEditId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [tpls, setTpls] = useState<Tpl[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTpls(JSON.parse(localStorage.getItem(TPL_KEY) ?? "[]"));
    } catch {
      setTpls([]);
    }
  }, []);
  const saveTpls = (t: Tpl[]) => {
    setTpls(t);
    localStorage.setItem(TPL_KEY, JSON.stringify(t));
  };

  const patch = (id: string, p: Partial<IndicatorInstance>) => onChange(indicators.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const editing = indicators.find((i) => i.id === editId);

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      onClick={() => {
        setTab(id);
        setEditId(null);
      }}
      className={`flex-1 rounded px-3 py-1.5 text-xs font-semibold ${tab === id ? "bg-accent text-white" : "text-muted hover:bg-panel2"}`}
    >
      {label}
    </button>
  );

  return (
    <Modal title="Indicators" onClose={onClose} wide>
      <div className="mb-3 flex gap-1 rounded-lg bg-bg p-1">
        {tabBtn("add", "Add")}
        {tabBtn("active", `Active (${indicators.length})`)}
        {tabBtn("templates", "Templates")}
      </div>

      {tab === "add" && (
        <div>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search indicators…"
            className="mb-3 w-full rounded border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
          />
          {GROUPS.map((g) => {
            const list = INDICATORS.filter((d) => d.group === g && d.name.toLowerCase().includes(filter.toLowerCase()));
            if (!list.length) return null;
            return (
              <div key={g} className="mb-3">
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted">{g}</div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {list.map((d) => (
                    <button
                      key={d.type}
                      onClick={() => {
                        const ins = newIndicator(d.type);
                        onChange([...indicators, ins]);
                        setEditId(ins.id);
                        setTab("active");
                      }}
                      className="flex items-center justify-between rounded border border-line px-3 py-2 text-left text-sm hover:border-accent hover:bg-panel2"
                    >
                      <span>{d.name}</span>
                      <span className="text-[10px] text-muted">{d.overlay ? "overlay" : "sub-window"}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "active" && !editing && (
        <div className="space-y-1">
          {indicators.length === 0 && <div className="py-8 text-center text-sm text-muted">No indicators on this chart. Use “Add” to insert one. Multiple instances of the same indicator are supported.</div>}
          {indicators.map((i) => (
            <div key={i.id} className="flex items-center gap-2 rounded border border-line px-3 py-2">
              <span className="flex gap-0.5">
                {i.colors.slice(0, 3).map((c, k) => (
                  <span key={k} className="h-3 w-3 rounded-full" style={{ background: c }} />
                ))}
              </span>
              <span className={`flex-1 truncate text-sm ${i.visible ? "" : "text-muted line-through"}`}>{indicatorLabel(i)}</span>
              <button className="rounded px-2 py-1 text-xs hover:bg-panel2" onClick={() => patch(i.id, { visible: !i.visible })}>
                {i.visible ? "Hide" : "Show"}
              </button>
              <button className="rounded px-2 py-1 text-xs text-accent hover:bg-panel2" onClick={() => setEditId(i.id)}>
                Settings
              </button>
              <button className="rounded px-2 py-1 text-xs text-down hover:bg-panel2" onClick={() => onChange(indicators.filter((x) => x.id !== i.id))}>
                Remove
              </button>
            </div>
          ))}
          {indicators.length > 0 && (
            <button className="mt-2 text-xs text-down hover:underline" onClick={() => onChange([])}>
              Remove all
            </button>
          )}
        </div>
      )}

      {tab === "active" && editing && (
        <div>
          <button className="mb-3 text-xs text-accent" onClick={() => setEditId(null)}>
            ← Back to list
          </button>
          <h3 className="mb-3 text-sm font-semibold">{INDICATOR_MAP[editing.type].name} settings</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {INDICATOR_MAP[editing.type].params.map((p) => (
              <label key={p.key} className="flex flex-col gap-1 text-xs">
                <span className="text-muted">{p.label}</span>
                {p.options ? (
                  <select
                    value={String(editing.params[p.key])}
                    onChange={(e) => patch(editing.id, { params: { ...editing.params, [p.key]: e.target.value } })}
                    className="rounded border border-line bg-bg px-2 py-1.5 text-sm"
                  >
                    {p.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={Number(editing.params[p.key])}
                    onChange={(e) => {
                      let v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      if (p.min !== undefined) v = Math.max(p.min, v);
                      if (p.max !== undefined) v = Math.min(p.max, v);
                      patch(editing.id, { params: { ...editing.params, [p.key]: v } });
                    }}
                    className="rounded border border-line bg-bg px-2 py-1.5 text-sm"
                  />
                )}
              </label>
            ))}
          </div>
          <h4 className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider text-muted">Colours</h4>
          <div className="flex flex-wrap gap-3">
            {editing.colors.map((c, k) => (
              <label key={k} className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  value={c}
                  onChange={(e) => patch(editing.id, { colors: editing.colors.map((x, j) => (j === k ? e.target.value : x)) })}
                  className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent"
                />
                Line {k + 1}
              </label>
            ))}
          </div>
          <button className="mt-5 rounded bg-accent px-4 py-2 text-sm font-semibold text-white" onClick={() => setEditId(null)}>
            Done
          </button>
        </div>
      )}

      {tab === "templates" && (
        <div>
          <button
            className="mb-3 rounded bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
            disabled={!indicators.length}
            onClick={() => {
              const name = window.prompt("Indicator template name");
              if (!name?.trim()) return;
              saveTpls([...tpls.filter((t) => t.name !== name.trim()), { name: name.trim(), items: indicators }]);
            }}
          >
            Save active indicators as template
          </button>
          {tpls.length === 0 && <div className="py-6 text-center text-sm text-muted">No saved indicator templates.</div>}
          {tpls.map((t) => (
            <div key={t.name} className="mb-1 flex items-center gap-2 rounded border border-line px-3 py-2 text-sm">
              <span className="flex-1">
                {t.name} <span className="text-xs text-muted">({t.items.length})</span>
              </span>
              <button
                className="rounded px-2 py-1 text-xs text-accent hover:bg-panel2"
                onClick={() => {
                  onChange([...indicators, ...t.items.map((i) => ({ ...newIndicator(i.type), params: i.params, colors: i.colors, visible: i.visible }))]);
                  setTab("active");
                }}
              >
                Apply
              </button>
              <button className="rounded px-2 py-1 text-xs text-down hover:bg-panel2" onClick={() => saveTpls(tpls.filter((x) => x.name !== t.name))}>
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
