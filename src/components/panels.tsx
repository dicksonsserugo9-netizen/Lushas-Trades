"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp, useQuotes, useWorkspace } from "@/components/providers";
import { CATEGORIES, Category, INSTRUMENTS, fmtPrice, getInstrument } from "@/lib/instruments";
import { INDICATORS, newIndicator } from "@/lib/indicators";
import { SMC_FEATURES } from "@/lib/smc";
import { Popover, StatusPill } from "@/components/ui";

/* ---------------------------------- Market Watch ---------------------------------- */

function WatchRow({ symbol, selected, onPick, onRemove }: { symbol: string; selected: boolean; onPick: () => void; onRemove: () => void }) {
  const { quotes } = useQuotes();
  const q = quotes[symbol];
  const inst = getInstrument(symbol);
  const prev = useRef(q.bid);
  const dir = useRef(0);
  if (q.bid !== prev.current) dir.current = q.bid > prev.current ? 1 : -1;
  useEffect(() => {
    prev.current = q.bid;
  });
  const points = Math.round((q.ask - q.bid) / Math.pow(10, -inst.digits));
  const col = dir.current > 0 ? "text-up" : dir.current < 0 ? "text-down" : "text-fg";
  return (
    <tr
      onClick={onPick}
      className={`group cursor-pointer border-b border-line/50 hover:bg-panel2 ${selected ? "bg-accent/10" : ""}`}
      aria-selected={selected}
    >
      <td className="whitespace-nowrap py-1.5 pl-2 pr-1 font-mono font-semibold">
        <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${q.source === "LIVE" ? "bg-up" : "bg-amber-400"}`} title={q.source === "LIVE" ? "Genuine Binance public data" : "DEMO simulated price"} />
        {symbol}
      </td>
      <td className={`num px-1 text-right ${col}`}>{fmtPrice(q.bid, inst.digits)}</td>
      <td className={`num px-1 text-right ${col}`}>{fmtPrice(q.ask, inst.digits)}</td>
      <td className="num px-1 text-right text-muted">{points}</td>
      <td className={`num px-1 text-right ${q.changePct >= 0 ? "text-up" : "text-down"}`}>
        {q.changePct >= 0 ? "+" : ""}
        {q.changePct.toFixed(2)}%
      </td>
      <td className="num hidden px-1 text-right text-muted xl:table-cell">{fmtPrice(q.high, inst.digits)}</td>
      <td className="num hidden px-1 text-right text-muted xl:table-cell">{fmtPrice(q.low, inst.digits)}</td>
      <td className="px-1 text-center">
        {q.source === "LIVE" ? <StatusPill kind="live">LIVE</StatusPill> : <StatusPill kind="demo">DEMO</StatusPill>}
      </td>
      <td className="pr-1 text-right">
        <button
          aria-label={`Remove ${symbol} from Market Watch`}
          title="Remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="text-muted opacity-0 hover:text-down group-hover:opacity-100 focus:opacity-100 max-lg:opacity-60"
        >
          ✕
        </button>
      </td>
    </tr>
  );
}

export function MarketWatch({ onPicked }: { onPicked?: () => void }) {
  const { ws, update, updateChart, activeChart } = useWorkspace();
  const { feed } = useQuotes();
  const [cat, setCat] = useState<Category | "All">("All");
  const [q, setQ] = useState("");
  const list = useMemo(
    () =>
      ws.watchlist.filter((s) => {
        const i = getInstrument(s);
        return (cat === "All" || i.category === cat) && (!q || s.toLowerCase().includes(q.toLowerCase()));
      }),
    [ws.watchlist, cat, q],
  );
  const addable = INSTRUMENTS.filter((i) => !ws.watchlist.includes(i.symbol));

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line px-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Market Watch</span>
        <span className="ml-auto text-[10px] text-muted">{feed.liveOk ? "Crypto: live · Others: DEMO" : "All prices: DEMO"}</span>
        <Popover
          width={240}
          align="right"
          title="Add symbol"
          className="rounded px-1.5 py-0.5 text-xs font-semibold text-accent hover:bg-panel2"
          trigger={() => <>＋ Add</>}
        >
          {(close) => (
            <div>
              {addable.length === 0 && <div className="p-2 text-xs text-muted">All symbols already listed.</div>}
              {addable.map((i) => (
                <button
                  key={i.symbol}
                  className="flex w-full justify-between rounded px-2 py-1.5 text-xs hover:bg-panel2"
                  onClick={() => {
                    update((w) => ({ ...w, watchlist: [...w.watchlist, i.symbol] }));
                    close();
                  }}
                >
                  <span className="font-mono font-semibold">{i.symbol}</span>
                  <span className="text-muted">{i.category}</span>
                </button>
              ))}
            </div>
          )}
        </Popover>
      </div>
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-1.5 py-1 [scrollbar-width:none]">
        {(["All", ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${cat === c ? "bg-accent text-white" : "bg-panel2 text-muted hover:text-fg"}`}
          >
            {c}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter…"
          aria-label="Filter symbols"
          className="ml-auto w-20 shrink-0 rounded border border-line bg-bg px-1.5 py-0.5 text-[11px] outline-none focus:border-accent"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[330px] border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-panel text-[10px] uppercase text-muted">
            <tr className="border-b border-line">
              <th className="py-1 pl-2 text-left font-semibold">Symbol</th>
              <th className="px-1 text-right font-semibold">Bid</th>
              <th className="px-1 text-right font-semibold">Ask</th>
              <th className="px-1 text-right font-semibold">Spr</th>
              <th className="px-1 text-right font-semibold">Day %</th>
              <th className="hidden px-1 text-right font-semibold xl:table-cell">High</th>
              <th className="hidden px-1 text-right font-semibold xl:table-cell">Low</th>
              <th className="px-1 text-center font-semibold">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <WatchRow
                key={s}
                symbol={s}
                selected={activeChart.symbol === s}
                onPick={() => {
                  updateChart(activeChart.id, { symbol: s });
                  onPicked?.();
                }}
                onRemove={() => update((w) => ({ ...w, watchlist: w.watchlist.filter((x) => x !== s) }))}
              />
            ))}
          </tbody>
        </table>
        {list.length === 0 && <div className="p-4 text-center text-xs text-muted">No symbols match. Use “＋ Add” to extend your Market Watch.</div>}
        <p className="p-2 text-[10px] leading-snug text-muted">
          <span className="text-up">●</span> genuine public crypto data (Binance, not a broker feed) · <span className="text-amber-400">●</span> DEMO simulated price. Broker-provided symbols and real FX/metal/index prices require a connected data provider.
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------- Navigator ---------------------------------- */

function Section({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line/60">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-1.5 px-2 py-1.5 text-left text-xs font-semibold hover:bg-panel2">
        <span className={`text-[9px] text-muted transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
        {title}
      </button>
      {open && <div className="pb-1 pl-5 pr-2 text-xs">{children}</div>}
    </div>
  );
}

export function Navigator() {
  const { activeChart, updateChart } = useWorkspace();
  const { toast } = useApp();
  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-8 shrink-0 items-center border-b border-line px-2 text-[11px] font-bold uppercase tracking-wider text-muted">Navigator</div>
      <div className="min-h-0 flex-1 overflow-auto">
        <Section title="Accounts" defaultOpen>
          <div className="flex items-center justify-between py-1">
            <span>Demo workspace</span>
            <StatusPill kind="demo">DEMO</StatusPill>
          </div>
          <div className="py-1 text-muted">No MT5 broker account connected.</div>
          <Link href="/connect" className="mb-1 inline-block text-accent hover:underline">
            Connect MT5 broker →
          </Link>
        </Section>
        <Section title="Indicators">
          {(["Trend", "Momentum", "Volatility", "Volume"] as const).map((g) => (
            <div key={g}>
              <div className="pt-1 text-[10px] font-bold uppercase text-muted">{g}</div>
              {INDICATORS.filter((i) => i.group === g).map((d) => (
                <button
                  key={d.type}
                  className="block w-full truncate rounded px-1.5 py-1 text-left hover:bg-panel2"
                  title={`Add ${d.name} to ${activeChart.symbol}`}
                  onClick={() => {
                    updateChart(activeChart.id, { indicators: [...activeChart.indicators, newIndicator(d.type)] });
                    toast(`${d.name} added to ${activeChart.symbol} ${activeChart.tf}`, "success");
                  }}
                >
                  {d.name}
                </button>
              ))}
            </div>
          ))}
        </Section>
        <Section title="Smart Money Concepts">
          {SMC_FEATURES.map((f) => (
            <label key={f.key} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-panel2">
              <input type="checkbox" checked={activeChart.smc[f.key]} onChange={(e) => updateChart(activeChart.id, { smc: { ...activeChart.smc, [f.key]: e.target.checked } })} />
              {f.label}
            </label>
          ))}
        </Section>
        <Section title="Expert Advisors">
          <p className="py-1 leading-snug text-muted">
            Native MT5 Expert Advisors (.ex5) cannot run in a browser. Automation requires a compatible server-side MT5 runtime — not configured. See Platform Status.
          </p>
        </Section>
        <Section title="Scripts">
          <p className="py-1 text-muted">No scripts installed.</p>
        </Section>
      </div>
    </div>
  );
}

/* ----------------------------- Account information ----------------------------- */

export function AccountInfo() {
  const rows = ["Balance", "Equity", "Credit", "Floating P/L", "Used margin", "Free margin", "Margin level", "Leverage", "Currency"];
  return (
    <div className="border-b border-line bg-panel">
      <div className="flex h-8 items-center justify-between border-b border-line px-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Account</span>
        <StatusPill kind="off">NOT CONNECTED</StatusPill>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 px-2 py-1.5 text-xs">
        {rows.map((r) => (
          <div key={r} className="flex justify-between">
            <dt className="text-muted">{r}</dt>
            <dd className="num text-muted">—</dd>
          </div>
        ))}
      </dl>
      <div className="px-2 pb-2 text-[11px] text-muted">
        Balances appear only from a genuinely connected broker account. None are shown or simulated here. <Link href="/connect" className="text-accent hover:underline">Connect account</Link>
      </div>
    </div>
  );
}

/* --------------------------------- Trade panel --------------------------------- */

const ORDER_TYPES = ["Market", "Buy Limit", "Sell Limit", "Buy Stop", "Sell Stop", "Buy Stop Limit", "Sell Stop Limit"] as const;

export function TradePanel() {
  const { activeChart, updateChart } = useWorkspace();
  const { quotes, online } = useQuotes();
  const symbol = activeChart.symbol;
  const inst = getInstrument(symbol);
  const q = quotes[symbol];
  const [type, setType] = useState<(typeof ORDER_TYPES)[number]>("Market");
  const [vol, setVol] = useState("0.10");
  const [price, setPrice] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [sl, setSl] = useState("");
  const [tp, setTp] = useState("");
  const [dev, setDev] = useState("10");
  const [exp, setExp] = useState("");
  const [comment, setComment] = useState("");

  const pending = type !== "Market";
  const isBuy = type.startsWith("Buy");
  const isStopLimit = type.includes("Stop Limit");
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  const warnings: string[] = [];
  const v = Number(vol);
  if (!Number.isFinite(v) || v <= 0) warnings.push("Volume must be greater than 0.");
  else if (v > 100) warnings.push("Volume exceeds the platform sanity limit (100 lots).");
  const pr = n(price);
  if (pending && (pr === null || !Number.isFinite(pr))) warnings.push("Entry price is required for pending orders.");
  if (pending && pr !== null && Number.isFinite(pr)) {
    if (type === "Buy Limit" && pr >= q.ask) warnings.push("Buy Limit price must be below the current Ask.");
    if (type === "Sell Limit" && pr <= q.bid) warnings.push("Sell Limit price must be above the current Bid.");
    if (type === "Buy Stop" && pr <= q.ask) warnings.push("Buy Stop price must be above the current Ask.");
    if (type === "Sell Stop" && pr >= q.bid) warnings.push("Sell Stop price must be below the current Bid.");
  }
  if (isStopLimit && !n(limitPrice)) warnings.push("Stop Limit orders need a limit price.");
  const ref = pending && pr ? pr : isBuy || type === "Market" ? q.ask : q.bid;
  const slv = n(sl);
  const tpv = n(tp);
  const buyish = type === "Market" ? true : isBuy;
  if (slv && Number.isFinite(slv) && (buyish ? slv >= ref : slv <= ref)) warnings.push(`Stop Loss must be ${buyish ? "below" : "above"} the entry for a ${buyish ? "buy" : "sell"}.`);
  if (tpv && Number.isFinite(tpv) && (buyish ? tpv <= ref : tpv >= ref)) warnings.push(`Take Profit must be ${buyish ? "above" : "below"} the entry for a ${buyish ? "buy" : "sell"}.`);
  if (comment.length > 31) warnings.push("MT5 comments are limited to 31 characters.");

  const field = "w-full rounded border border-line bg-bg px-2 py-1.5 text-xs num outline-none focus:border-accent";
  const lbl = "flex flex-col gap-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted";
  const disabledReason = !online ? "Offline — trading disabled" : "No broker account connected — trading disabled";

  return (
    <div className="bg-panel">
      <div className="flex h-8 items-center justify-between border-b border-line px-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Trade</span>
        <StatusPill kind="off">TRADING DISABLED</StatusPill>
      </div>
      <div className="space-y-2 p-2">
        <div className="grid grid-cols-2 gap-2">
          <label className={lbl}>
            Symbol
            <select value={symbol} onChange={(e) => updateChart(activeChart.id, { symbol: e.target.value })} className={field}>
              {INSTRUMENTS.map((i) => (
                <option key={i.symbol}>{i.symbol}</option>
              ))}
            </select>
          </label>
          <label className={lbl}>
            Order type
            <select value={type} onChange={(e) => setType(e.target.value as (typeof ORDER_TYPES)[number])} className={field}>
              {ORDER_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className={lbl}>
            Volume (lots)
            <input inputMode="decimal" value={vol} onChange={(e) => setVol(e.target.value)} className={field} />
          </label>
          <label className={lbl}>
            Deviation (pts)
            <input inputMode="numeric" value={dev} onChange={(e) => setDev(e.target.value)} className={field} />
          </label>
          {pending && (
            <label className={lbl}>
              {isStopLimit ? "Stop price" : "Entry price"}
              <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={fmtPrice(q.ask, inst.digits)} className={field} />
            </label>
          )}
          {isStopLimit && (
            <label className={lbl}>
              Limit price
              <input inputMode="decimal" value={limitPrice} onChange={(e) => setLimitPrice(e.target.value)} className={field} />
            </label>
          )}
          <label className={lbl}>
            Stop Loss
            <input inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} placeholder="0 = none" className={field} />
          </label>
          <label className={lbl}>
            Take Profit
            <input inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} placeholder="0 = none" className={field} />
          </label>
          {pending && (
            <label className={`${lbl} col-span-2`}>
              Expiration (optional)
              <input type="datetime-local" value={exp} onChange={(e) => setExp(e.target.value)} className={field} />
            </label>
          )}
          <label className={`${lbl} col-span-2`}>
            Comment
            <input value={comment} onChange={(e) => setComment(e.target.value)} maxLength={40} className={field} />
          </label>
        </div>

        {warnings.length > 0 && (
          <ul className="space-y-0.5 rounded border border-amber-400/30 bg-amber-400/5 p-2 text-[11px] text-amber-400">
            {warnings.map((w) => (
              <li key={w}>⚠ {w}</li>
            ))}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button disabled title={disabledReason} className="cursor-not-allowed rounded bg-down/25 py-2 text-center opacity-60">
            <span className="block text-[10px] font-bold text-down">SELL</span>
            <span className="num text-sm font-bold text-down">{fmtPrice(q.bid, inst.digits)}</span>
          </button>
          <button disabled title={disabledReason} className="cursor-not-allowed rounded bg-up/25 py-2 text-center opacity-60">
            <span className="block text-[10px] font-bold text-up">BUY</span>
            <span className="num text-sm font-bold text-up">{fmtPrice(q.ask, inst.digits)}</span>
          </button>
        </div>
        <div className="rounded border border-line bg-bg p-2 text-[11px] leading-snug text-muted">
          <b className="text-down">{disabledReason}.</b> Order execution is only enabled after a broker connection confirms an authorised trading session. No orders are simulated or reported as filled here.
          {q.source === "DEMO" && <span className="text-amber-400"> Prices for {symbol} are DEMO.</span>}
        </div>
        <div className="flex gap-2 text-xs">
          <Link href="/risk" className="flex-1 rounded border border-line py-1.5 text-center hover:bg-panel2">
            Risk calculator
          </Link>
          <Link href="/connect" className="flex-1 rounded bg-accent py-1.5 text-center font-semibold text-white">
            Connect broker
          </Link>
        </div>
      </div>
    </div>
  );
}
