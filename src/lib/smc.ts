import { Candle } from "./timeframes";

/**
 * Smart Money Concepts auto-detection.
 * Output items are AUTO-DETECTED heuristics (rendered dashed + tagged "AUTO"),
 * visually distinct from manually drawn objects. They are analytical aids, not signals.
 */

export type SmcKey =
  | "bos"
  | "choch"
  | "mss"
  | "ob"
  | "breaker"
  | "fvg"
  | "imbalance"
  | "sweep"
  | "eqh"
  | "eql"
  | "bsl"
  | "ssl"
  | "premdisc"
  | "pdhl"
  | "pwhl"
  | "session";

export interface SmcFeature {
  key: SmcKey;
  label: string;
  group: "Structure" | "Zones" | "Liquidity" | "Levels";
}

export const SMC_FEATURES: SmcFeature[] = [
  { key: "bos", label: "Break of Structure (BOS)", group: "Structure" },
  { key: "choch", label: "Change of Character (CHoCH)", group: "Structure" },
  { key: "mss", label: "Market Structure Shift (MSS)", group: "Structure" },
  { key: "ob", label: "Order Blocks", group: "Zones" },
  { key: "breaker", label: "Breaker Blocks", group: "Zones" },
  { key: "fvg", label: "Fair Value Gaps (FVG)", group: "Zones" },
  { key: "imbalance", label: "Imbalances (volume)", group: "Zones" },
  { key: "premdisc", label: "Premium / Discount Zones", group: "Zones" },
  { key: "sweep", label: "Liquidity Sweeps", group: "Liquidity" },
  { key: "eqh", label: "Equal Highs", group: "Liquidity" },
  { key: "eql", label: "Equal Lows", group: "Liquidity" },
  { key: "bsl", label: "Buy-side Liquidity", group: "Liquidity" },
  { key: "ssl", label: "Sell-side Liquidity", group: "Liquidity" },
  { key: "pdhl", label: "Previous Day High / Low", group: "Levels" },
  { key: "pwhl", label: "Previous Week High / Low", group: "Levels" },
  { key: "session", label: "Session High / Low", group: "Levels" },
];

export type SmcToggles = Record<SmcKey, boolean>;

export const DEFAULT_SMC: SmcToggles = Object.fromEntries(SMC_FEATURES.map((f) => [f.key, false])) as SmcToggles;

export interface SmcItem {
  feature: SmcKey;
  kind: "line" | "zone" | "marker";
  t1: number;
  /** null = extend to the right edge of the chart */
  t2: number | null;
  p1: number;
  p2: number;
  label: string;
  color: string;
  dashed?: boolean;
  /** marker direction: 1 above bar, -1 below bar */
  dir?: 1 | -1;
}

const BULL = "#26a69a";
const BEAR = "#ef5350";
const BLUE = "#4aa3ff";
const GOLD = "#f5a623";
const PURPLE = "#b388ff";

interface Pivot {
  i: number;
  price: number;
  high: boolean;
}

function computeAtr(c: Candle[], n = 14): number[] {
  const out: number[] = new Array(c.length).fill(0);
  let acc = 0;
  for (let i = 0; i < c.length; i++) {
    const tr =
      i === 0
        ? c[i].high - c[i].low
        : Math.max(c[i].high - c[i].low, Math.abs(c[i].high - c[i - 1].close), Math.abs(c[i].low - c[i - 1].close));
    acc = i < n ? (acc * i + tr) / (i + 1) : (acc * (n - 1) + tr) / n;
    out[i] = acc;
  }
  return out;
}

export function detectSmc(c: Candle[], tfSec: number, on: SmcToggles): SmcItem[] {
  const items: SmcItem[] = [];
  const n = c.length;
  if (n < 30 || !Object.values(on).some(Boolean)) return items;
  const atr = computeAtr(c);
  const K = 3;
  const lookback = Math.max(0, n - 400);

  // ---- pivots
  const pivots: Pivot[] = [];
  for (let i = Math.max(K, lookback); i < n - K; i++) {
    let hi = true;
    let lo = true;
    for (let j = 1; j <= K; j++) {
      if (c[i].high <= c[i - j].high || c[i].high < c[i + j].high) hi = false;
      if (c[i].low >= c[i - j].low || c[i].low > c[i + j].low) lo = false;
    }
    if (hi) pivots.push({ i, price: c[i].high, high: true });
    if (lo) pivots.push({ i, price: c[i].low, high: false });
  }
  pivots.sort((a, b) => a.i - b.i);
  const pHigh = pivots.filter((p) => p.high);
  const pLow = pivots.filter((p) => !p.high);

  // ---- structure (BOS / CHoCH / MSS) + order blocks + breakers
  let trend = 0;
  let lastH: (Pivot & { broken: boolean }) | null = null;
  let lastL: (Pivot & { broken: boolean }) | null = null;
  let pi = 0;
  const obs: SmcItem[] = [];
  const breakers: SmcItem[] = [];
  for (let j = Math.max(lookback, K); j < n; j++) {
    while (pi < pivots.length && pivots[pi].i + K <= j) {
      const p = pivots[pi++];
      if (p.high) lastH = { ...p, broken: false };
      else lastL = { ...p, broken: false };
    }
    const body = Math.abs(c[j].close - c[j].open);
    const displaced = body > 1.5 * atr[j];
    if (lastH && !lastH.broken && c[j].close > lastH.price) {
      lastH.broken = true;
      const flip = trend === -1;
      const kind: SmcKey = flip ? (displaced ? "mss" : "choch") : "bos";
      items.push({ feature: kind, kind: "line", t1: c[lastH.i].time, t2: c[j].time, p1: lastH.price, p2: lastH.price, label: kind.toUpperCase(), color: flip ? GOLD : BULL, dashed: true });
      trend = 1;
      // bullish order block: last bearish candle at/before the impulse low
      let m = lastH.i;
      for (let q = lastH.i; q <= j; q++) if (c[q].low < c[m].low) m = q;
      let ob = -1;
      for (let q = m; q >= Math.max(0, m - 6); q--) {
        if (c[q].close < c[q].open) {
          ob = q;
          break;
        }
      }
      if (ob >= 0) {
        let mit: number | null = null;
        for (let q = j + 1; q < n; q++) {
          if (c[q].close < c[ob].low) {
            mit = q;
            break;
          }
        }
        obs.push({ feature: "ob", kind: "zone", t1: c[ob].time, t2: mit !== null ? c[mit].time : null, p1: c[ob].high, p2: c[ob].low, label: "Bull OB", color: BULL, dashed: true });
        if (mit !== null) {
          let brk: number | null = null;
          for (let q = mit + 1; q < n; q++) {
            if (c[q].close > c[ob].high) {
              brk = q;
              break;
            }
          }
          breakers.push({ feature: "breaker", kind: "zone", t1: c[mit].time, t2: brk !== null ? c[brk].time : null, p1: c[ob].high, p2: c[ob].low, label: "Bear Breaker", color: PURPLE, dashed: true });
        }
      }
    }
    if (lastL && !lastL.broken && c[j].close < lastL.price) {
      lastL.broken = true;
      const flip = trend === 1;
      const kind: SmcKey = flip ? (displaced ? "mss" : "choch") : "bos";
      items.push({ feature: kind, kind: "line", t1: c[lastL.i].time, t2: c[j].time, p1: lastL.price, p2: lastL.price, label: kind.toUpperCase(), color: flip ? GOLD : BEAR, dashed: true });
      trend = -1;
      let m = lastL.i;
      for (let q = lastL.i; q <= j; q++) if (c[q].high > c[m].high) m = q;
      let ob = -1;
      for (let q = m; q >= Math.max(0, m - 6); q--) {
        if (c[q].close > c[q].open) {
          ob = q;
          break;
        }
      }
      if (ob >= 0) {
        let mit: number | null = null;
        for (let q = j + 1; q < n; q++) {
          if (c[q].close > c[ob].high) {
            mit = q;
            break;
          }
        }
        obs.push({ feature: "ob", kind: "zone", t1: c[ob].time, t2: mit !== null ? c[mit].time : null, p1: c[ob].high, p2: c[ob].low, label: "Bear OB", color: BEAR, dashed: true });
        if (mit !== null) {
          let brk: number | null = null;
          for (let q = mit + 1; q < n; q++) {
            if (c[q].close < c[ob].low) {
              brk = q;
              break;
            }
          }
          breakers.push({ feature: "breaker", kind: "zone", t1: c[mit].time, t2: brk !== null ? c[brk].time : null, p1: c[ob].high, p2: c[ob].low, label: "Bull Breaker", color: BLUE, dashed: true });
        }
      }
    }
  }
  items.push(...obs.slice(-8), ...breakers.slice(-4));

  // ---- fair value gaps & imbalances
  const fvgs: SmcItem[] = [];
  const imbs: SmcItem[] = [];
  for (let i = Math.max(2, lookback); i < n; i++) {
    if (c[i].low > c[i - 2].high && c[i].low - c[i - 2].high > 0.1 * atr[i]) {
      const bottom = c[i - 2].high;
      let filled = false;
      for (let q = i + 1; q < n; q++) if (c[q].close < bottom) filled = true;
      if (!filled) fvgs.push({ feature: "fvg", kind: "zone", t1: c[i - 2].time, t2: null, p1: c[i].low, p2: bottom, label: "FVG", color: BULL, dashed: true });
    } else if (c[i].high < c[i - 2].low && c[i - 2].low - c[i].high > 0.1 * atr[i]) {
      const top = c[i - 2].low;
      let filled = false;
      for (let q = i + 1; q < n; q++) if (c[q].close > top) filled = true;
      if (!filled) fvgs.push({ feature: "fvg", kind: "zone", t1: c[i - 2].time, t2: null, p1: top, p2: c[i].high, label: "FVG", color: BEAR, dashed: true });
    }
    // volume imbalance: body gap while wicks still overlap
    const bt = Math.max(c[i - 1].open, c[i - 1].close);
    const bb = Math.min(c[i - 1].open, c[i - 1].close);
    const ct = Math.max(c[i].open, c[i].close);
    const cb = Math.min(c[i].open, c[i].close);
    if (cb > bt && c[i].low <= c[i - 1].high && cb - bt > 0.1 * atr[i]) {
      let filled = false;
      for (let q = i + 1; q < n; q++) if (c[q].low <= bt) filled = true;
      if (!filled) imbs.push({ feature: "imbalance", kind: "zone", t1: c[i - 1].time, t2: null, p1: cb, p2: bt, label: "VI", color: BLUE, dashed: true });
    } else if (ct < bb && c[i].high >= c[i - 1].low && bb - ct > 0.1 * atr[i]) {
      let filled = false;
      for (let q = i + 1; q < n; q++) if (c[q].high >= bb) filled = true;
      if (!filled) imbs.push({ feature: "imbalance", kind: "zone", t1: c[i - 1].time, t2: null, p1: bb, p2: ct, label: "VI", color: GOLD, dashed: true });
    }
  }
  items.push(...fvgs.slice(-10), ...imbs.slice(-6));

  // ---- equal highs / lows
  for (let a = 1; a < pHigh.length; a++) {
    for (const b of [a - 1, a - 2]) {
      if (b < 0) continue;
      if (Math.abs(pHigh[a].price - pHigh[b].price) < 0.12 * atr[pHigh[a].i]) {
        items.push({ feature: "eqh", kind: "line", t1: c[pHigh[b].i].time, t2: c[pHigh[a].i].time, p1: pHigh[b].price, p2: pHigh[a].price, label: "EQH", color: GOLD, dashed: true });
      }
    }
  }
  for (let a = 1; a < pLow.length; a++) {
    for (const b of [a - 1, a - 2]) {
      if (b < 0) continue;
      if (Math.abs(pLow[a].price - pLow[b].price) < 0.12 * atr[pLow[a].i]) {
        items.push({ feature: "eql", kind: "line", t1: c[pLow[b].i].time, t2: c[pLow[a].i].time, p1: pLow[b].price, p2: pLow[a].price, label: "EQL", color: GOLD, dashed: true });
      }
    }
  }

  // ---- liquidity pools (unswept) and sweeps
  const bsl: SmcItem[] = [];
  const ssl: SmcItem[] = [];
  const sweeps: SmcItem[] = [];
  for (const p of pHigh) {
    let first = -1;
    for (let q = p.i + K + 1; q < n; q++) {
      if (c[q].high > p.price) {
        first = q;
        break;
      }
    }
    if (first < 0) bsl.push({ feature: "bsl", kind: "line", t1: c[p.i].time, t2: null, p1: p.price, p2: p.price, label: "BSL", color: BEAR, dashed: true });
    else if (c[first].close < p.price) sweeps.push({ feature: "sweep", kind: "marker", t1: c[first].time, t2: c[first].time, p1: c[first].high, p2: c[first].high, label: "Sweep ↓", color: BEAR, dir: 1 });
  }
  for (const p of pLow) {
    let first = -1;
    for (let q = p.i + K + 1; q < n; q++) {
      if (c[q].low < p.price) {
        first = q;
        break;
      }
    }
    if (first < 0) ssl.push({ feature: "ssl", kind: "line", t1: c[p.i].time, t2: null, p1: p.price, p2: p.price, label: "SSL", color: BULL, dashed: true });
    else if (c[first].close > p.price) sweeps.push({ feature: "sweep", kind: "marker", t1: c[first].time, t2: c[first].time, p1: c[first].low, p2: c[first].low, label: "Sweep ↑", color: BULL, dir: -1 });
  }
  items.push(...bsl.slice(-4), ...ssl.slice(-4), ...sweeps.slice(-8));

  // ---- premium / discount
  {
    const win = pivots.filter((p) => p.i >= n - 150);
    const hs = win.filter((p) => p.high);
    const ls = win.filter((p) => !p.high);
    if (hs.length && ls.length) {
      const top = hs.reduce((a, b) => (b.price > a.price ? b : a));
      const bot = ls.reduce((a, b) => (b.price < a.price ? b : a));
      const mid = (top.price + bot.price) / 2;
      const t1 = c[Math.min(top.i, bot.i)].time;
      items.push({ feature: "premdisc", kind: "zone", t1, t2: null, p1: top.price, p2: mid, label: "Premium", color: BEAR });
      items.push({ feature: "premdisc", kind: "zone", t1, t2: null, p1: mid, p2: bot.price, label: "Discount", color: BULL });
      items.push({ feature: "premdisc", kind: "line", t1, t2: null, p1: mid, p2: mid, label: "EQ 50%", color: "#9e9e9e", dashed: true });
    }
  }

  // ---- previous day / week high-low
  const group = (keyFn: (t: number) => number) => {
    const g = new Map<number, { hi: number; lo: number; start: number }>();
    for (const x of c) {
      const k = keyFn(x.time);
      const e = g.get(k);
      if (!e) g.set(k, { hi: x.high, lo: x.low, start: x.time });
      else {
        e.hi = Math.max(e.hi, x.high);
        e.lo = Math.min(e.lo, x.low);
      }
    }
    return [...g.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  };
  if (tfSec < 86400) {
    const days = group((t) => Math.floor(t / 86400));
    if (days.length >= 2) {
      const cur = days[days.length - 1];
      const prev = days[days.length - 2];
      items.push({ feature: "pdhl", kind: "line", t1: cur.start, t2: null, p1: prev.hi, p2: prev.hi, label: "PDH", color: BLUE, dashed: true });
      items.push({ feature: "pdhl", kind: "line", t1: cur.start, t2: null, p1: prev.lo, p2: prev.lo, label: "PDL", color: BLUE, dashed: true });
    }
  }
  if (tfSec < 604800) {
    const weeks = group((t) => Math.floor((t - 4 * 86400) / 604800));
    if (weeks.length >= 2) {
      const cur = weeks[weeks.length - 1];
      const prev = weeks[weeks.length - 2];
      items.push({ feature: "pwhl", kind: "line", t1: cur.start, t2: null, p1: prev.hi, p2: prev.hi, label: "PWH", color: PURPLE, dashed: true });
      items.push({ feature: "pwhl", kind: "line", t1: cur.start, t2: null, p1: prev.lo, p2: prev.lo, label: "PWL", color: PURPLE, dashed: true });
    }
  }

  // ---- session high / low (UTC sessions, intraday only)
  if (tfSec <= 14400) {
    const lastDay = Math.floor(c[n - 1].time / 86400);
    const sessions: [string, number, number, string][] = [
      ["Asia", 0, 8, "#4aa3ff"],
      ["London", 7, 16, "#f5a623"],
      ["New York", 12, 21, "#b388ff"],
    ];
    for (const day of [lastDay - 1, lastDay]) {
      for (const [name, h1, h2, color] of sessions) {
        const s = day * 86400 + h1 * 3600;
        const e = day * 86400 + h2 * 3600;
        let hi = -Infinity;
        let lo = Infinity;
        for (const x of c) {
          if (x.time >= s && x.time < e) {
            hi = Math.max(hi, x.high);
            lo = Math.min(lo, x.low);
          }
        }
        if (hi > lo) items.push({ feature: "session", kind: "zone", t1: s, t2: e, p1: hi, p2: lo, label: `${name} H/L`, color, dashed: true });
      }
    }
  }

  return items.filter((it) => on[it.feature]);
}
