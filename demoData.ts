import { getInstrument } from "./instruments";
import { Candle, TF_SECONDS, Timeframe } from "./timeframes";

/**
 * DEMO DATA ONLY.
 * Everything produced in this file is synthetic and must always be labelled
 * "DEMO" / "SIMULATED" in the UI. It is never a real market price.
 */

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface Quote {
  symbol: string;
  bid: number;
  ask: number;
  high: number;
  low: number;
  open: number;
  changePct: number;
  ts: number;
  source: "DEMO" | "LIVE";
  status: string;
}

/** Deterministic synthetic candle history ending at `endPrice`. */
export function generateDemoCandles(
  symbol: string,
  tf: Timeframe,
  count: number,
  endPrice: number,
  nowSec: number,
): Candle[] {
  const inst = getInstrument(symbol);
  const sec = TF_SECONDS[tf];
  const rnd = mulberry32(hashString(symbol + tf));
  const lastBucket = Math.floor(nowSec / sec) * sec;
  // per-bar volatility from daily vol (random walk scaling)
  const barVol = (inst.demoVol / 100) * Math.sqrt(Math.min(sec, 86400 * 30) / 86400);
  const raw: Candle[] = [];
  let price = 100;
  let drift = 0;
  for (let i = 0; i < count; i++) {
    const regime = 0.6 + 0.9 * Math.abs(Math.sin(i / 37 + (hashString(symbol) % 7)));
    drift = drift * 0.92 + gauss(rnd) * barVol * 0.12;
    const open = price;
    const steps = 6;
    let hi = open;
    let lo = open;
    let p = open;
    for (let s = 0; s < steps; s++) {
      p = p * (1 + (drift / steps) * 2 + (gauss(rnd) * barVol * regime) / Math.sqrt(steps));
      hi = Math.max(hi, p);
      lo = Math.min(lo, p);
    }
    const volume = Math.round((200 + rnd() * 800) * regime * (1 + Math.abs(p / open - 1) * 400));
    raw.push({
      time: lastBucket - (count - 1 - i) * sec,
      open,
      high: hi,
      low: lo,
      close: p,
      volume,
    });
    price = p;
  }
  const k = endPrice / raw[raw.length - 1].close;
  return raw.map((c) => ({
    time: c.time,
    open: c.open * k,
    high: c.high * k,
    low: c.low * k,
    close: c.close * k,
    volume: c.volume,
  }));
}

export function initialDemoQuote(symbol: string): Quote {
  const inst = getInstrument(symbol);
  const spread = inst.spreadPts * (inst.pipSize / (inst.category === "Forex" ? 10 : 1));
  const mid = inst.demoBase;
  return {
    symbol,
    bid: mid - spread / 2,
    ask: mid + spread / 2,
    high: mid,
    low: mid,
    open: mid,
    changePct: 0,
    ts: Date.now(),
    source: "DEMO",
    status: "DEMO",
  };
}

export function spreadOf(symbol: string, price: number): number {
  const inst = getInstrument(symbol);
  void price;
  return inst.spreadPts * (inst.pipSize / (inst.category === "Forex" ? 10 : 1));
}

/** One random-walk step of the DEMO quote simulator. */
export function stepDemoQuote(q: Quote, rnd: () => number = Math.random): Quote {
  const inst = getInstrument(q.symbol);
  const mid = (q.bid + q.ask) / 2;
  const perSecVol = (inst.demoVol / 100) / Math.sqrt(86400);
  const next = mid * (1 + gauss(rnd) * perSecVol * 2.2);
  const spread = spreadOf(q.symbol, next);
  const bid = next - spread / 2;
  const ask = next + spread / 2;
  return {
    ...q,
    bid,
    ask,
    high: Math.max(q.high, ask),
    low: Math.min(q.low, bid),
    changePct: ((next - q.open) / q.open) * 100,
    ts: Date.now(),
  };
}
