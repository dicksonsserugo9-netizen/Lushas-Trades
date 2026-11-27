"use client";

import { useState } from "react";
import { useApp, useQuotes, useWorkspace } from "@/components/providers";
import { INSTRUMENTS, fmtPrice, getInstrument } from "@/lib/instruments";
import { Empty, StatusPill } from "@/components/ui";

const TABS = ["Trade", "History", "Alerts", "Calendar", "News", "Journal", "Status"] as const;
type Tab = (typeof TABS)[number];

const th = "px-2 py-1 text-left text-[10px] font-semibold uppercase text-muted whitespace-nowrap";

function PositionsTable() {
  const cols = ["Ticket", "Symbol", "Type", "Volume", "Price", "S/L", "T/P", "Current", "Swap", "Comm.", "Profit", "Opened"];
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[760px] border-collapse text-xs">
          <thead className="sticky top-0 bg-panel">
            <tr className="border-b border-line">
              {cols.map((c) => (
                <th key={c} className={th}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
        </table>
        <Empty title="No open positions or pending orders">
          Positions and orders are shown only from a genuinely connected broker account (or the Phase 2 demo trading engine). Nothing is simulated here. Sorting, filtering, SL/TP modification, partial close, break-even and trailing stop activate with a trading connection.
        </Empty>
      </div>
      <div className="flex shrink-0 items-center justify-between border-t border-line px-2 py-1 text-[11px]">
        <span className="text-muted">Balance — · Equity — · Margin — · Free — · Level —</span>
        <button disabled className="cursor-not-allowed rounded border border-line px-2 py-0.5 text-muted opacity-60" title="No trading connection">
          Close all…
        </button>
      </div>
    </div>
  );
}

function Alerts() {
  const { alerts, addAlert, removeAlert, toggleAlert, notifPermission, requestNotifications, toast } = useApp();
  const { activeChart } = useWorkspace();
  const { quotes } = useQuotes();
  const [symbol, setSymbol] = useState(activeChart.symbol);
  const [cond, setCond] = useState<"above" | "below">("above");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const q = quotes[symbol];
  const inst = getInstrument(symbol);
  const f = "rounded border border-line bg-bg px-2 py-1 text-xs outline-none focus:border-accent";
  return (
    <div className="flex h-full flex-col md:flex-row">
      <form
        className="flex shrink-0 flex-wrap items-end gap-2 border-b border-line p-2 md:w-72 md:flex-col md:items-stretch md:border-b-0 md:border-r"
        onSubmit={(e) => {
          e.preventDefault();
          const p = Number(price);
          if (!Number.isFinite(p) || p <= 0) return toast("Enter a valid alert price", "error");
          addAlert({ symbol, condition: cond, price: p, note });
          setPrice("");
          setNote("");
          toast(`Alert created: ${symbol} ${cond} ${p}`, "success");
        }}
      >
        <div className="flex gap-2">
          <select aria-label="Alert symbol" value={symbol} onChange={(e) => setSymbol(e.target.value)} className={`${f} flex-1`}>
            {INSTRUMENTS.map((i) => (
              <option key={i.symbol}>{i.symbol}</option>
            ))}
          </select>
          <select aria-label="Condition" value={cond} onChange={(e) => setCond(e.target.value as "above" | "below")} className={f}>
            <option value="above">crosses above</option>
            <option value="below">crosses below</option>
          </select>
        </div>
        <div className="flex gap-2">
          <input aria-label="Alert price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={`Price (now ${fmtPrice(q.bid, inst.digits)})`} className={`${f} num flex-1`} />
          <button className="rounded bg-accent px-3 py-1 text-xs font-semibold text-white">Add</button>
        </div>
        <input aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={f} maxLength={80} />
        <div className="text-[11px] leading-snug text-muted">
          In-app alerts evaluate while this tab is open. {q.source === "DEMO" && <span className="text-amber-400">{symbol} price is DEMO.</span>}
          <div className="mt-1">
            Browser notifications:{" "}
            {notifPermission === "granted" ? (
              <span className="text-up">enabled</span>
            ) : notifPermission === "unsupported" ? (
              "unsupported"
            ) : notifPermission === "denied" ? (
              <span className="text-down">blocked in browser settings</span>
            ) : (
              <button type="button" onClick={requestNotifications} className="text-accent hover:underline">
                enable
              </button>
            )}
          </div>
          <div className="mt-1">Indicator, margin, SL/TP, execution and connection alerts need a backend / broker connection.</div>
        </div>
      </form>
      <div className="min-h-0 flex-1 overflow-auto">
        {alerts.length === 0 ? (
          <Empty title="No alerts">Create a price alert on the left, or right-click-style: select a horizontal line on the chart and press “🔔 Alert”.</Empty>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-panel">
              <tr className="border-b border-line">
                <th className={th}>Symbol</th>
                <th className={th}>Condition</th>
                <th className={th}>Status</th>
                <th className={th}>Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} className="border-b border-line/50">
                  <td className="px-2 py-1.5 font-mono font-semibold">{a.symbol}</td>
                  <td className="num px-2">
                    {a.condition} {a.price}
                  </td>
                  <td className="px-2">{a.triggered ? <StatusPill kind="warn">TRIGGERED {new Date(a.triggered).toLocaleTimeString()}</StatusPill> : a.active ? <StatusPill kind="live">ACTIVE</StatusPill> : <StatusPill kind="off">PAUSED</StatusPill>}</td>
                  <td className="px-2 text-muted">{a.note}</td>
                  <td className="whitespace-nowrap px-2 text-right">
                    <button className="px-1 text-accent hover:underline" onClick={() => toggleAlert(a.id)}>
                      {a.active ? "Pause" : "Re-arm"}
                    </button>
                    <button aria-label="Delete alert" className="px-1 text-muted hover:text-down" onClick={() => removeAlert(a.id)}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Journal() {
  const { journal, clearJournal } = useApp();
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 justify-between border-b border-line px-2 py-1 text-[11px] text-muted">
        <span>Terminal journal (this session)</span>
        <button className="hover:text-down" onClick={clearJournal}>
          Clear
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto font-mono text-[11px]">
        {journal.length === 0 && <Empty title="Journal is empty" />}
        {journal.map((j) => (
          <div key={j.id} className="flex gap-2 border-b border-line/40 px-2 py-0.5">
            <span className="shrink-0 text-muted">{new Date(j.ts).toLocaleTimeString()}</span>
            <span className={j.level === "error" ? "text-down" : j.level === "warn" ? "text-amber-400" : j.level === "success" ? "text-up" : ""}>{j.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusTab() {
  const { feed, online } = useQuotes();
  const { swState, installed } = useApp();
  const rows: [string, React.ReactNode][] = [
    ["Network", online ? <StatusPill key="n" kind="live">ONLINE</StatusPill> : <StatusPill key="n" kind="off">OFFLINE</StatusPill>],
    ["Broker connection", <StatusPill key="b" kind="off">NOT CONFIGURED</StatusPill>],
    ["Trading", <StatusPill key="t" kind="off">DISABLED</StatusPill>],
    ["Account mode", <StatusPill key="m" kind="demo">DEMO MODE</StatusPill>],
    ["Crypto price feed", feed.liveOk ? <StatusPill key="c" kind="live">LIVE · Binance public</StatusPill> : <StatusPill key="c" kind="demo">UNAVAILABLE → DEMO</StatusPill>],
    ["Last live tick", feed.lastLive ? new Date(feed.lastLive).toLocaleTimeString() : "—"],
    ["FX / metals / indices / energy", <StatusPill key="f" kind="demo">DEMO SIMULATION</StatusPill>],
    ["Service worker", swState],
    ["Installed as app", installed ? "yes" : "no"],
  ];
  return (
    <div className="grid h-full grid-cols-1 gap-x-8 overflow-auto p-2 text-xs sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between border-b border-line/50 py-1.5">
          <span className="text-muted">{k}</span>
          <span className="num">{v}</span>
        </div>
      ))}
      {feed.error && <div className="col-span-full pt-2 text-amber-400">Feed message: {feed.error}</div>}
    </div>
  );
}

export default function Toolbox() {
  const [tab, setTab] = useState<Tab>("Trade");
  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div role="tablist" className="flex h-8 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line px-1 [scrollbar-width:none]">
        <span className="hidden px-2 text-[11px] font-bold uppercase tracking-wider text-muted sm:inline">Toolbox</span>
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`h-7 shrink-0 rounded px-2.5 text-xs font-medium ${tab === t ? "bg-accent/15 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1" role="tabpanel">
        {tab === "Trade" && <PositionsTable />}
        {tab === "History" && (
          <Empty title="No trade history">
            Closed trades, deposits/withdrawals and performance analytics (win rate, profit factor, drawdown, equity curve) are computed from genuine account history once a broker connection or demo engine is active.
          </Empty>
        )}
        {tab === "Alerts" && <Alerts />}
        {tab === "Calendar" && (
          <Empty title="Economic calendar — data source not configured">
            Events are never fabricated. Connect an authorised calendar provider (e.g. via a server-side API key) to show times, impact, previous / forecast / actual values.
          </Empty>
        )}
        {tab === "News" && (
          <Empty title="News feed — data source not configured">
            Financial news requires a licensed provider. No placeholder headlines are shown.
          </Empty>
        )}
        {tab === "Journal" && <Journal />}
        {tab === "Status" && <StatusTab />}
      </div>
    </div>
  );
}
