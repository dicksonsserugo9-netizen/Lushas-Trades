import { Candle } from "@/lib/timeframes";
import { OutputSeries } from "@/lib/indicators";

/** Logical bar index (fractional) of a time, extrapolating beyond the loaded data. */
export function logicalOfTime(c: Candle[], t: number, sec: number): number {
  const n = c.length;
  if (n === 0) return 0;
  if (t >= c[n - 1].time) return n - 1 + (t - c[n - 1].time) / sec;
  if (t <= c[0].time) return (t - c[0].time) / sec;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (c[mid].time <= t) lo = mid;
    else hi = mid;
  }
  const span = c[hi].time - c[lo].time || sec;
  return lo + (t - c[lo].time) / span;
}

export function timeOfLogical(c: Candle[], l: number, sec: number): number {
  const n = c.length;
  if (n === 0) return 0;
  if (l >= n - 1) return c[n - 1].time + (l - (n - 1)) * sec;
  if (l <= 0) return c[0].time + l * sec;
  const i = Math.floor(l);
  return c[i].time + (l - i) * (c[i + 1].time - c[i].time);
}

export interface IndPoint {
  time: number;
  value: number;
  color?: string;
}

export function toIndData(s: OutputSeries, c: Candle[], sec: number): IndPoint[] {
  const out: IndPoint[] = [];
  const n = c.length;
  const shift = s.shift ?? 0;
  for (let i = 0; i < s.values.length; i++) {
    const v = s.values[i];
    if (v === null || !Number.isFinite(v)) continue;
    const idx = i + shift;
    if (idx < 0) continue;
    const time = idx < n ? c[idx].time : c[n - 1].time + (idx - n + 1) * sec;
    const pt: IndPoint = { time, value: v };
    const col = s.pointColors?.[i];
    if (col) pt.color = col;
    out.push(pt);
  }
  return out;
}

export function makeTzFormatters(tz: string) {
  const base = tz === "local" ? {} : { timeZone: tz };
  const full = new Intl.DateTimeFormat("en-GB", {
    ...base,
    day: "2-digit",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hm = new Intl.DateTimeFormat("en-GB", { ...base, hour: "2-digit", minute: "2-digit", hour12: false });
  const day = new Intl.DateTimeFormat("en-GB", { ...base, day: "numeric" });
  const mon = new Intl.DateTimeFormat("en-GB", { ...base, month: "short" });
  const yr = new Intl.DateTimeFormat("en-GB", { ...base, year: "numeric" });
  return {
    time: (sec: number) => full.format(new Date(sec * 1000)),
    tick: (sec: number, type: number) => {
      const d = new Date(sec * 1000);
      if (type === 0) return yr.format(d);
      if (type === 1) return mon.format(d);
      if (type === 2) return day.format(d);
      return hm.format(d);
    },
  };
}
