import { Candle } from "./timeframes";

export type Params = Record<string, number | string>;
type N = number | null;

export interface ParamDef {
  key: string;
  label: string;
  def: number | string;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
}

export interface OutputSeries {
  name: string;
  kind: "line" | "hist" | "dots";
  values: N[];
  /** index into the instance colour array */
  colorIdx: number;
  /** per-point colour override (same length as values) */
  pointColors?: (string | undefined)[];
  /** bars to shift the series forward (+) or backward (-) in time */
  shift?: number;
  width?: number;
  dashed?: boolean;
}

export interface Fill {
  a: number;
  b: number;
  /** colour when series a above b */
  up: string;
  /** colour when series a below b */
  down: string;
}

export interface IndicatorResult {
  series: OutputSeries[];
  levels?: number[];
  fills?: Fill[];
}

export type IndicatorGroup = "Trend" | "Momentum" | "Volatility" | "Volume";

export interface IndicatorDef {
  type: string;
  name: string;
  group: IndicatorGroup;
  overlay: boolean;
  params: ParamDef[];
  colors: string[];
  compute: (c: Candle[], p: Params) => IndicatorResult;
}

export interface IndicatorInstance {
  id: string;
  type: string;
  params: Params;
  colors: string[];
  visible: boolean;
}

/* ------------------------------ helpers ------------------------------ */

const num = (p: Params, k: string): number => Number(p[k]);

function srcOf(c: Candle, s: string): number {
  switch (s) {
    case "open":
      return c.open;
    case "high":
      return c.high;
    case "low":
      return c.low;
    case "hl2":
      return (c.high + c.low) / 2;
    case "hlc3":
      return (c.high + c.low + c.close) / 3;
    default:
      return c.close;
  }
}

function sma(a: N[], n: number): N[] {
  const out: N[] = new Array(a.length).fill(null);
  let sum = 0;
  let cnt = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v !== null) {
      sum += v;
      cnt++;
    }
    const old = i - n >= 0 ? a[i - n] : null;
    if (old !== null) {
      sum -= old;
      cnt--;
    }
    if (cnt === n) out[i] = sum / n;
  }
  return out;
}

function ema(a: N[], n: number): N[] {
  const out: N[] = new Array(a.length).fill(null);
  const k = 2 / (n + 1);
  let prev: number | null = null;
  let seed: number[] = [];
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v === null) continue;
    if (prev === null) {
      seed.push(v);
      if (seed.length === n) {
        prev = seed.reduce((x, y) => x + y, 0) / n;
        out[i] = prev;
        seed = [];
      }
    } else {
      prev = v * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

/** Wilder's smoothing (SMMA / RMA) */
function rma(a: N[], n: number): N[] {
  const out: N[] = new Array(a.length).fill(null);
  let prev: number | null = null;
  const seed: number[] = [];
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v === null) continue;
    if (prev === null) {
      seed.push(v);
      if (seed.length === n) {
        prev = seed.reduce((x, y) => x + y, 0) / n;
        out[i] = prev;
      }
    } else {
      prev = (prev * (n - 1) + v) / n;
      out[i] = prev;
    }
  }
  return out;
}

function wma(a: N[], n: number): N[] {
  const out: N[] = new Array(a.length).fill(null);
  const denom = (n * (n + 1)) / 2;
  for (let i = n - 1; i < a.length; i++) {
    let s = 0;
    let ok = true;
    for (let j = 0; j < n; j++) {
      const v = a[i - j];
      if (v === null) {
        ok = false;
        break;
      }
      s += v * (n - j);
    }
    if (ok) out[i] = s / denom;
  }
  return out;
}

function stdev(a: N[], n: number): N[] {
  const m = sma(a, n);
  const out: N[] = new Array(a.length).fill(null);
  for (let i = n - 1; i < a.length; i++) {
    const mean = m[i];
    if (mean === null) continue;
    let s = 0;
    for (let j = 0; j < n; j++) s += ((a[i - j] as number) - mean) ** 2;
    out[i] = Math.sqrt(s / n);
  }
  return out;
}

function highest(a: number[], n: number, i: number): number {
  let m = -Infinity;
  for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.max(m, a[j]);
  return m;
}
function lowest(a: number[], n: number, i: number): number {
  let m = Infinity;
  for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.min(m, a[j]);
  return m;
}

function trueRange(c: Candle[]): number[] {
  return c.map((x, i) =>
    i === 0
      ? x.high - x.low
      : Math.max(x.high - x.low, Math.abs(x.high - c[i - 1].close), Math.abs(x.low - c[i - 1].close)),
  );
}

function atrOf(c: Candle[], n: number): N[] {
  return rma(trueRange(c), n);
}

function maBy(method: string, a: N[], n: number): N[] {
  switch (method) {
    case "EMA":
      return ema(a, n);
    case "WMA":
      return wma(a, n);
    case "SMMA":
      return rma(a, n);
    default:
      return sma(a, n);
  }
}

const closes = (c: Candle[]): N[] => c.map((x) => x.close);

const SOURCES = ["close", "open", "high", "low", "hl2", "hlc3"];

function maDef(type: string, name: string, method: string | null, color: string): IndicatorDef {
  const params: ParamDef[] = [
    { key: "period", label: "Period", def: 20, min: 1, max: 500, step: 1 },
    { key: "shift", label: "Shift", def: 0, min: -50, max: 50, step: 1 },
    { key: "source", label: "Apply to", def: "close", options: SOURCES },
  ];
  if (!method) params.unshift({ key: "method", label: "Method", def: "SMA", options: ["SMA", "EMA", "WMA", "SMMA"] });
  return {
    type,
    name,
    group: "Trend",
    overlay: true,
    params,
    colors: [color],
    compute: (c, p) => {
      const src = c.map((x) => srcOf(x, String(p.source)));
      const v = maBy(method ?? String(p.method), src, num(p, "period"));
      return { series: [{ name: name, kind: "line", values: v, colorIdx: 0, shift: num(p, "shift") }] };
    },
  };
}

/* ------------------------------ registry ------------------------------ */

export const INDICATORS: IndicatorDef[] = [
  maDef("ma", "Moving Average", null, "#f5a623"),
  maDef("sma", "SMA", "SMA", "#4aa3ff"),
  maDef("ema", "EMA", "EMA", "#f5d142"),
  maDef("wma", "WMA", "WMA", "#c07bff"),
  {
    type: "macd",
    name: "MACD",
    group: "Trend",
    overlay: false,
    params: [
      { key: "fast", label: "Fast EMA", def: 12, min: 1, max: 200, step: 1 },
      { key: "slow", label: "Slow EMA", def: 26, min: 2, max: 400, step: 1 },
      { key: "signal", label: "Signal", def: 9, min: 1, max: 100, step: 1 },
    ],
    colors: ["#4aa3ff", "#f5a623", "#26a69a", "#ef5350"],
    compute: (c, p) => {
      const cl = closes(c);
      const f = ema(cl, num(p, "fast"));
      const s = ema(cl, num(p, "slow"));
      const macd = f.map((v, i) => (v !== null && s[i] !== null ? v - (s[i] as number) : null));
      const sig = ema(macd, num(p, "signal"));
      const hist = macd.map((v, i) => (v !== null && sig[i] !== null ? v - (sig[i] as number) : null));
      return {
        series: [
          { name: "Histogram", kind: "hist", values: hist, colorIdx: 2, pointColors: hist.map((v) => (v === null ? undefined : v >= 0 ? "#26a69a99" : "#ef535099")) },
          { name: "MACD", kind: "line", values: macd, colorIdx: 0 },
          { name: "Signal", kind: "line", values: sig, colorIdx: 1 },
        ],
        levels: [0],
      };
    },
  },
  {
    type: "adx",
    name: "ADX",
    group: "Trend",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 14, min: 2, max: 200, step: 1 }],
    colors: ["#e0e0e0", "#26a69a", "#ef5350"],
    compute: (c, p) => {
      const n = num(p, "period");
      const plus: number[] = [0];
      const minus: number[] = [0];
      for (let i = 1; i < c.length; i++) {
        const up = c[i].high - c[i - 1].high;
        const dn = c[i - 1].low - c[i].low;
        plus.push(up > dn && up > 0 ? up : 0);
        minus.push(dn > up && dn > 0 ? dn : 0);
      }
      const atr = atrOf(c, n);
      const sp = rma(plus, n);
      const sm = rma(minus, n);
      const pdi = sp.map((v, i) => (v !== null && atr[i] ? (100 * v) / (atr[i] as number) : null));
      const mdi = sm.map((v, i) => (v !== null && atr[i] ? (100 * v) / (atr[i] as number) : null));
      const dx = pdi.map((v, i) => {
        const m = mdi[i];
        if (v === null || m === null) return null;
        return v + m === 0 ? 0 : (100 * Math.abs(v - m)) / (v + m);
      });
      return {
        series: [
          { name: "ADX", kind: "line", values: rma(dx, n), colorIdx: 0, width: 2 },
          { name: "+DI", kind: "line", values: pdi, colorIdx: 1 },
          { name: "-DI", kind: "line", values: mdi, colorIdx: 2 },
        ],
        levels: [25],
      };
    },
  },
  {
    type: "ichimoku",
    name: "Ichimoku Cloud",
    group: "Trend",
    overlay: true,
    params: [
      { key: "tenkan", label: "Tenkan-sen", def: 9, min: 1, max: 200, step: 1 },
      { key: "kijun", label: "Kijun-sen", def: 26, min: 1, max: 200, step: 1 },
      { key: "senkou", label: "Senkou Span B", def: 52, min: 1, max: 400, step: 1 },
    ],
    colors: ["#2196f3", "#ef5350", "#26a69a", "#ef9a9a", "#9e9e9e"],
    compute: (c, p) => {
      const hi = c.map((x) => x.high);
      const lo = c.map((x) => x.low);
      const mid = (n: number): N[] =>
        c.map((_, i) => (i < n - 1 ? null : (highest(hi, n, i) + lowest(lo, n, i)) / 2));
      const t = mid(num(p, "tenkan"));
      const k = mid(num(p, "kijun"));
      const a = t.map((v, i) => (v !== null && k[i] !== null ? (v + (k[i] as number)) / 2 : null));
      const b = mid(num(p, "senkou"));
      const sh = num(p, "kijun");
      return {
        series: [
          { name: "Tenkan", kind: "line", values: t, colorIdx: 0, width: 1 },
          { name: "Kijun", kind: "line", values: k, colorIdx: 1, width: 1 },
          { name: "Senkou A", kind: "line", values: a, colorIdx: 2, shift: sh, width: 1 },
          { name: "Senkou B", kind: "line", values: b, colorIdx: 3, shift: sh, width: 1 },
          { name: "Chikou", kind: "line", values: closes(c), colorIdx: 4, shift: -sh, width: 1, dashed: true },
        ],
        fills: [{ a: 2, b: 3, up: "rgba(38,166,154,0.16)", down: "rgba(239,83,80,0.16)" }],
      };
    },
  },
  {
    type: "psar",
    name: "Parabolic SAR",
    group: "Trend",
    overlay: true,
    params: [
      { key: "step", label: "Step", def: 0.02, min: 0.001, max: 1, step: 0.001 },
      { key: "max", label: "Maximum", def: 0.2, min: 0.01, max: 1, step: 0.01 },
    ],
    colors: ["#e0e0e0"],
    compute: (c, p) => {
      const step = num(p, "step");
      const max = num(p, "max");
      const out: N[] = new Array(c.length).fill(null);
      if (c.length < 3) return { series: [{ name: "SAR", kind: "dots", values: out, colorIdx: 0 }] };
      let up = c[1].close >= c[0].close;
      let af = step;
      let ep = up ? c[0].high : c[0].low;
      let sar = up ? c[0].low : c[0].high;
      for (let i = 1; i < c.length; i++) {
        sar = sar + af * (ep - sar);
        if (up) {
          sar = Math.min(sar, c[i - 1].low, i > 1 ? c[i - 2].low : c[i - 1].low);
          if (c[i].low < sar) {
            up = false;
            sar = ep;
            ep = c[i].low;
            af = step;
          } else if (c[i].high > ep) {
            ep = c[i].high;
            af = Math.min(af + step, max);
          }
        } else {
          sar = Math.max(sar, c[i - 1].high, i > 1 ? c[i - 2].high : c[i - 1].high);
          if (c[i].high > sar) {
            up = true;
            sar = ep;
            ep = c[i].high;
            af = step;
          } else if (c[i].low < ep) {
            ep = c[i].low;
            af = Math.min(af + step, max);
          }
        }
        out[i] = sar;
      }
      return { series: [{ name: "SAR", kind: "dots", values: out, colorIdx: 0 }] };
    },
  },
  {
    type: "supertrend",
    name: "Supertrend",
    group: "Trend",
    overlay: true,
    params: [
      { key: "period", label: "ATR period", def: 10, min: 1, max: 200, step: 1 },
      { key: "mult", label: "Multiplier", def: 3, min: 0.1, max: 20, step: 0.1 },
    ],
    colors: ["#26a69a", "#ef5350"],
    compute: (c, p) => {
      const n = num(p, "period");
      const m = num(p, "mult");
      const atr = atrOf(c, n);
      const out: N[] = new Array(c.length).fill(null);
      const colors: (string | undefined)[] = new Array(c.length).fill(undefined);
      let fu = 0;
      let fl = 0;
      let dir = 1;
      for (let i = 0; i < c.length; i++) {
        const a = atr[i];
        if (a === null) continue;
        const hl2 = (c[i].high + c[i].low) / 2;
        const bu = hl2 + m * a;
        const bl = hl2 - m * a;
        if (out[i - 1] === null || i === 0) {
          fu = bu;
          fl = bl;
          dir = 1;
        } else {
          fu = bu < fu || c[i - 1].close > fu ? bu : fu;
          fl = bl > fl || c[i - 1].close < fl ? bl : fl;
          if (dir === 1 && c[i].close < fl) dir = -1;
          else if (dir === -1 && c[i].close > fu) dir = 1;
        }
        out[i] = dir === 1 ? fl : fu;
        colors[i] = dir === 1 ? "#26a69a" : "#ef5350";
      }
      return { series: [{ name: "Supertrend", kind: "line", values: out, colorIdx: 0, pointColors: colors, width: 2 }] };
    },
  },
  {
    type: "rsi",
    name: "RSI",
    group: "Momentum",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 14, min: 2, max: 200, step: 1 }],
    colors: ["#b388ff"],
    compute: (c, p) => {
      const n = num(p, "period");
      const gain: N[] = [null];
      const loss: N[] = [null];
      for (let i = 1; i < c.length; i++) {
        const d = c[i].close - c[i - 1].close;
        gain.push(Math.max(d, 0));
        loss.push(Math.max(-d, 0));
      }
      const ag = rma(gain, n);
      const al = rma(loss, n);
      const v = ag.map((g, i) => (g === null || al[i] === null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + g / (al[i] as number))));
      return { series: [{ name: "RSI", kind: "line", values: v, colorIdx: 0 }], levels: [30, 50, 70] };
    },
  },
  {
    type: "stoch",
    name: "Stochastic",
    group: "Momentum",
    overlay: false,
    params: [
      { key: "k", label: "%K period", def: 14, min: 1, max: 200, step: 1 },
      { key: "d", label: "%D period", def: 3, min: 1, max: 100, step: 1 },
      { key: "slow", label: "Slowing", def: 3, min: 1, max: 100, step: 1 },
    ],
    colors: ["#4aa3ff", "#f5a623"],
    compute: (c, p) => {
      const hi = c.map((x) => x.high);
      const lo = c.map((x) => x.low);
      const kn = num(p, "k");
      const raw: N[] = c.map((x, i) => {
        if (i < kn - 1) return null;
        const h = highest(hi, kn, i);
        const l = lowest(lo, kn, i);
        return h === l ? 50 : ((x.close - l) / (h - l)) * 100;
      });
      const k = sma(raw, num(p, "slow"));
      const d = sma(k, num(p, "d"));
      return {
        series: [
          { name: "%K", kind: "line", values: k, colorIdx: 0 },
          { name: "%D", kind: "line", values: d, colorIdx: 1 },
        ],
        levels: [20, 80],
      };
    },
  },
  {
    type: "cci",
    name: "CCI",
    group: "Momentum",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 20, min: 2, max: 300, step: 1 }],
    colors: ["#26c6da"],
    compute: (c, p) => {
      const n = num(p, "period");
      const tp: N[] = c.map((x) => (x.high + x.low + x.close) / 3);
      const m = sma(tp, n);
      const v: N[] = tp.map((t, i) => {
        const mean = m[i];
        if (mean === null) return null;
        let dev = 0;
        for (let j = 0; j < n; j++) dev += Math.abs((tp[i - j] as number) - mean);
        dev /= n;
        return dev === 0 ? 0 : ((t as number) - mean) / (0.015 * dev);
      });
      return { series: [{ name: "CCI", kind: "line", values: v, colorIdx: 0 }], levels: [-100, 0, 100] };
    },
  },
  {
    type: "momentum",
    name: "Momentum",
    group: "Momentum",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 10, min: 1, max: 300, step: 1 }],
    colors: ["#ffb74d"],
    compute: (c, p) => {
      const n = num(p, "period");
      const v: N[] = c.map((x, i) => (i < n ? null : (x.close / c[i - n].close) * 100));
      return { series: [{ name: "Momentum", kind: "line", values: v, colorIdx: 0 }], levels: [100] };
    },
  },
  {
    type: "willr",
    name: "Williams %R",
    group: "Momentum",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 14, min: 2, max: 300, step: 1 }],
    colors: ["#ff8a65"],
    compute: (c, p) => {
      const n = num(p, "period");
      const hi = c.map((x) => x.high);
      const lo = c.map((x) => x.low);
      const v: N[] = c.map((x, i) => {
        if (i < n - 1) return null;
        const h = highest(hi, n, i);
        const l = lowest(lo, n, i);
        return h === l ? -50 : ((h - x.close) / (h - l)) * -100;
      });
      return { series: [{ name: "%R", kind: "line", values: v, colorIdx: 0 }], levels: [-80, -20] };
    },
  },
  {
    type: "roc",
    name: "ROC",
    group: "Momentum",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 12, min: 1, max: 300, step: 1 }],
    colors: ["#81c784"],
    compute: (c, p) => {
      const n = num(p, "period");
      const v: N[] = c.map((x, i) => (i < n ? null : ((x.close - c[i - n].close) / c[i - n].close) * 100));
      return { series: [{ name: "ROC", kind: "line", values: v, colorIdx: 0 }], levels: [0] };
    },
  },
  {
    type: "bb",
    name: "Bollinger Bands",
    group: "Volatility",
    overlay: true,
    params: [
      { key: "period", label: "Period", def: 20, min: 2, max: 300, step: 1 },
      { key: "dev", label: "Deviation", def: 2, min: 0.1, max: 10, step: 0.1 },
    ],
    colors: ["#4aa3ff", "#4aa3ff", "#4aa3ff"],
    compute: (c, p) => {
      const n = num(p, "period");
      const d = num(p, "dev");
      const cl = closes(c);
      const mid = sma(cl, n);
      const sd = stdev(cl, n);
      const up = mid.map((m, i) => (m !== null && sd[i] !== null ? m + d * (sd[i] as number) : null));
      const lo = mid.map((m, i) => (m !== null && sd[i] !== null ? m - d * (sd[i] as number) : null));
      return {
        series: [
          { name: "Upper", kind: "line", values: up, colorIdx: 0, width: 1 },
          { name: "Basis", kind: "line", values: mid, colorIdx: 1, width: 1, dashed: true },
          { name: "Lower", kind: "line", values: lo, colorIdx: 2, width: 1 },
        ],
        fills: [{ a: 0, b: 2, up: "rgba(74,163,255,0.08)", down: "rgba(74,163,255,0.08)" }],
      };
    },
  },
  {
    type: "atr",
    name: "ATR",
    group: "Volatility",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 14, min: 1, max: 300, step: 1 }],
    colors: ["#ffca28"],
    compute: (c, p) => ({ series: [{ name: "ATR", kind: "line", values: atrOf(c, num(p, "period")), colorIdx: 0 }] }),
  },
  {
    type: "keltner",
    name: "Keltner Channels",
    group: "Volatility",
    overlay: true,
    params: [
      { key: "period", label: "EMA period", def: 20, min: 2, max: 300, step: 1 },
      { key: "atr", label: "ATR period", def: 10, min: 1, max: 300, step: 1 },
      { key: "mult", label: "Multiplier", def: 2, min: 0.1, max: 10, step: 0.1 },
    ],
    colors: ["#ab47bc", "#ab47bc", "#ab47bc"],
    compute: (c, p) => {
      const mid = ema(closes(c), num(p, "period"));
      const atr = atrOf(c, num(p, "atr"));
      const m = num(p, "mult");
      const up = mid.map((v, i) => (v !== null && atr[i] !== null ? v + m * (atr[i] as number) : null));
      const lo = mid.map((v, i) => (v !== null && atr[i] !== null ? v - m * (atr[i] as number) : null));
      return {
        series: [
          { name: "Upper", kind: "line", values: up, colorIdx: 0, width: 1 },
          { name: "Middle", kind: "line", values: mid, colorIdx: 1, width: 1, dashed: true },
          { name: "Lower", kind: "line", values: lo, colorIdx: 2, width: 1 },
        ],
        fills: [{ a: 0, b: 2, up: "rgba(171,71,188,0.07)", down: "rgba(171,71,188,0.07)" }],
      };
    },
  },
  {
    type: "donchian",
    name: "Donchian Channels",
    group: "Volatility",
    overlay: true,
    params: [{ key: "period", label: "Period", def: 20, min: 2, max: 300, step: 1 }],
    colors: ["#26a69a", "#9e9e9e", "#ef5350"],
    compute: (c, p) => {
      const n = num(p, "period");
      const hi = c.map((x) => x.high);
      const lo = c.map((x) => x.low);
      const up: N[] = c.map((_, i) => (i < n - 1 ? null : highest(hi, n, i)));
      const dn: N[] = c.map((_, i) => (i < n - 1 ? null : lowest(lo, n, i)));
      const mid = up.map((u, i) => (u !== null && dn[i] !== null ? (u + (dn[i] as number)) / 2 : null));
      return {
        series: [
          { name: "Upper", kind: "line", values: up, colorIdx: 0, width: 1 },
          { name: "Middle", kind: "line", values: mid, colorIdx: 1, width: 1, dashed: true },
          { name: "Lower", kind: "line", values: dn, colorIdx: 2, width: 1 },
        ],
        fills: [{ a: 0, b: 2, up: "rgba(158,158,158,0.07)", down: "rgba(158,158,158,0.07)" }],
      };
    },
  },
  {
    type: "volume",
    name: "Volume",
    group: "Volume",
    overlay: false,
    params: [{ key: "ma", label: "MA period (0 = off)", def: 20, min: 0, max: 300, step: 1 }],
    colors: ["#26a69a", "#ef5350", "#f5a623"],
    compute: (c, p) => {
      const vol: N[] = c.map((x) => x.volume);
      const res: OutputSeries[] = [
        {
          name: "Volume",
          kind: "hist",
          values: vol,
          colorIdx: 0,
          pointColors: c.map((x) => (x.close >= x.open ? "#26a69a99" : "#ef535099")),
        },
      ];
      const n = num(p, "ma");
      if (n > 0) res.push({ name: "Vol MA", kind: "line", values: sma(vol, n), colorIdx: 2, width: 1 });
      return { series: res };
    },
  },
  {
    type: "obv",
    name: "On Balance Volume",
    group: "Volume",
    overlay: false,
    params: [],
    colors: ["#64b5f6"],
    compute: (c) => {
      let acc = 0;
      const v: N[] = c.map((x, i) => {
        if (i > 0) acc += x.close > c[i - 1].close ? x.volume : x.close < c[i - 1].close ? -x.volume : 0;
        return acc;
      });
      return { series: [{ name: "OBV", kind: "line", values: v, colorIdx: 0 }] };
    },
  },
  {
    type: "mfi",
    name: "Money Flow Index",
    group: "Volume",
    overlay: false,
    params: [{ key: "period", label: "Period", def: 14, min: 2, max: 300, step: 1 }],
    colors: ["#4db6ac"],
    compute: (c, p) => {
      const n = num(p, "period");
      const tp = c.map((x) => (x.high + x.low + x.close) / 3);
      const pos: number[] = [0];
      const neg: number[] = [0];
      for (let i = 1; i < c.length; i++) {
        const mf = tp[i] * c[i].volume;
        pos.push(tp[i] > tp[i - 1] ? mf : 0);
        neg.push(tp[i] < tp[i - 1] ? mf : 0);
      }
      const v: N[] = c.map((_, i) => {
        if (i < n) return null;
        let ps = 0;
        let ns = 0;
        for (let j = 0; j < n; j++) {
          ps += pos[i - j];
          ns += neg[i - j];
        }
        return ns === 0 ? 100 : 100 - 100 / (1 + ps / ns);
      });
      return { series: [{ name: "MFI", kind: "line", values: v, colorIdx: 0 }], levels: [20, 80] };
    },
  },
  {
    type: "ad",
    name: "Accumulation/Distribution",
    group: "Volume",
    overlay: false,
    params: [],
    colors: ["#ba68c8"],
    compute: (c) => {
      let acc = 0;
      const v: N[] = c.map((x) => {
        const range = x.high - x.low;
        const mfm = range === 0 ? 0 : (x.close - x.low - (x.high - x.close)) / range;
        acc += mfm * x.volume;
        return acc;
      });
      return { series: [{ name: "A/D", kind: "line", values: v, colorIdx: 0 }] };
    },
  },
];

export const INDICATOR_MAP: Record<string, IndicatorDef> = Object.fromEntries(INDICATORS.map((d) => [d.type, d]));

export function defaultParams(def: IndicatorDef): Params {
  return Object.fromEntries(def.params.map((p) => [p.key, p.def]));
}

export function newIndicator(type: string): IndicatorInstance {
  const def = INDICATOR_MAP[type];
  return {
    id: `${type}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    params: defaultParams(def),
    colors: [...def.colors],
    visible: true,
  };
}

export function indicatorLabel(i: IndicatorInstance): string {
  const def = INDICATOR_MAP[i.type];
  const vals = def.params
    .filter((p) => p.key !== "source" && p.key !== "shift")
    .map((p) => String(i.params[p.key]));
  return `${def.name}${vals.length ? ` (${vals.join(", ")})` : ""}`;
}
