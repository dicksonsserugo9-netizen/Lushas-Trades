"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  IChartApi,
  ISeriesApi,
  LineSeries,
  LineStyle,
  SeriesType,
  Time,
  createChart,
} from "lightweight-charts";
import { ChartState, useApp, useQuotes, useWorkspace } from "@/components/providers";
import { getInstrument } from "@/lib/instruments";
import { Candle, TF_SECONDS, toHeikinAshi } from "@/lib/timeframes";
import { generateDemoCandles } from "@/lib/demoData";
import { INDICATOR_MAP, IndicatorInstance, IndicatorResult, indicatorLabel } from "@/lib/indicators";
import { detectSmc, SmcItem } from "@/lib/smc";
import {
  Drawing,
  DPoint,
  Geo,
  Mapper,
  TOOL_MAP,
  ToolId,
  DrawType,
  newDrawing,
  renderDrawing,
  rgba,
} from "@/lib/drawings";
import { logicalOfTime, makeTzFormatters, timeOfLogical, toIndData } from "./geometry";
import ChartToolbar from "./ChartToolbar";
import DrawingToolbar from "./DrawingToolbar";
import IndicatorDialog from "./IndicatorDialog";
import SelectedDrawingBar from "./SelectedDrawingBar";

interface Props {
  chart: ChartState;
  active: boolean;
  onActivate: () => void;
  onClose?: () => void;
}

interface IndEntry {
  inst: IndicatorInstance;
  series: ISeriesApi<SeriesType>[];
  result: IndicatorResult;
}

interface Draft {
  drawing: Drawing;
  placed: number;
  need: number;
  startX: number;
  startY: number;
  down: boolean;
  brush?: boolean;
}

interface DragState {
  id: string;
  mode: "handle" | "body";
  idx: number;
  startX: number;
  startY: number;
  orig: DPoint[];
  moved: boolean;
}

const DRAW_KEY = "lushas.drawings.v1";

function loadDrawings(symbol: string): Drawing[] {
  try {
    const all = JSON.parse(localStorage.getItem(DRAW_KEY) ?? "{}") as Record<string, Drawing[]>;
    return Array.isArray(all[symbol]) ? all[symbol] : [];
  } catch {
    return [];
  }
}
function saveDrawings(symbol: string, list: Drawing[]) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAW_KEY) ?? "{}") as Record<string, Drawing[]>;
    all[symbol] = list;
    localStorage.setItem(DRAW_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export default function ChartPanel({ chart, active, onActivate, onClose }: Props) {
  const { ws, hydrated, updateChart } = useWorkspace();
  const { quotes, online } = useQuotes();
  const { addAlert, toast, log } = useApp();
  const inst = getInstrument(chart.symbol);
  const sec = TF_SECONDS[chart.tf];
  const app = ws.appearance;
  const dark = ws.theme === "dark";

  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const mainTypeRef = useRef<string>("");
  const volRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const indRef = useRef<IndEntry[]>([]);
  const candlesRef = useRef<Candle[]>([]);
  const sourceRef = useRef<"LIVE" | "DEMO">("DEMO");
  const quotesRef = useRef(quotes);
  const secRef = useRef(sec);
  const digitsRef = useRef(inst.digits);
  const smcRef = useRef<SmcItem[]>([]);
  const dirtyRef = useRef(true);
  const lastFitVersion = useRef(-1);
  const loadedKey = useRef("");

  const [dataVersion, setDataVersion] = useState(0);
  const [dataState, setDataState] = useState<{ loading: boolean; source: "LIVE" | "DEMO"; error: string | null }>({
    loading: true,
    source: "DEMO",
    error: null,
  });
  const [hover, setHover] = useState<{ o: number; h: number; l: number; c: number } | null>(null);
  const [showInd, setShowInd] = useState(false);
  const [full, setFull] = useState(false);

  /* ----- drawing state ----- */
  const [tool, setTool] = useState<ToolId>("cursor");
  const [keepTool, setKeepTool] = useState(false);
  const [dstate, setDstate] = useState<{ symbol: string; list: Drawing[] }>({ symbol: "", list: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const drawings = useMemo(() => (dstate.symbol === chart.symbol ? dstate.list : []), [dstate, chart.symbol]);
  const drawingsRef = useRef<Drawing[]>([]);
  const selectedRef = useRef<string | null>(null);
  const toolRef = useRef<ToolId>("cursor");
  const keepRef = useRef(false);
  const draftRef = useRef<Draft | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const hoverIdRef = useRef<string | null>(null);
  const geoRef = useRef<Map<string, Geo>>(new Map());
  const colorRef = useRef("#4aa3ff");

  useEffect(() => {
    drawingsRef.current = drawings;
    selectedRef.current = selectedId;
    toolRef.current = tool;
    keepRef.current = keepTool;
    secRef.current = sec;
    digitsRef.current = inst.digits;
    quotesRef.current = quotes;
    dirtyRef.current = true;
  });

  const setDrawings = useCallback((fn: (l: Drawing[]) => Drawing[]) => {
    setDstate((s) => ({ symbol: s.symbol, list: fn(s.list) }));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDstate({ symbol: chart.symbol, list: loadDrawings(chart.symbol) });
    setSelectedId(null);
    draftRef.current = null;
  }, [chart.symbol]);

  useEffect(() => {
    if (dstate.symbol === chart.symbol && dstate.symbol) saveDrawings(dstate.symbol, dstate.list);
  }, [dstate, chart.symbol]);

  /* ----- palette ----- */
  const palette = useMemo(
    () => ({
      bg: app.bg || (dark ? "#0b0e13" : "#ffffff"),
      text: dark ? "#8b95a5" : "#4a5565",
      grid: dark ? "#161b24" : "#e9edf2",
      sep: dark ? "#1c2330" : "#d5dbe3",
      cross: dark ? "#5b6573" : "#8a94a3",
      accent: "#4aa3ff",
    }),
    [app.bg, dark],
  );

  /* ----- chart creation ----- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ch = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0b0e13" },
        textColor: "#8b95a5",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 11,
        attributionLogo: true,
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.1 } },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 8, barSpacing: 8 },
      handleScale: { axisPressedMouseMove: true },
    });
    chartRef.current = ch;
    ch.subscribeCrosshairMove((p) => {
      const s = mainRef.current;
      const d = s && p.seriesData.get(s);
      if (!d) return setHover(null);
      const o = d as { open?: number; high?: number; low?: number; close?: number; value?: number };
      if (o.open !== undefined) setHover({ o: o.open, h: o.high!, l: o.low!, c: o.close! });
      else if (o.value !== undefined) setHover({ o: o.value, h: o.value, l: o.value, c: o.value });
    });
    return () => {
      ch.remove();
      chartRef.current = null;
      mainRef.current = null;
      volRef.current = null;
      indRef.current = [];
      mainTypeRef.current = "";
    };
  }, []);

  /* appearance / theme / timezone */
  useEffect(() => {
    const ch = chartRef.current;
    if (!ch) return;
    const tz = makeTzFormatters(app.timezone);
    ch.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.text,
        panes: { separatorColor: palette.sep, separatorHoverColor: palette.cross },
      },
      grid: {
        vertLines: { color: palette.grid, visible: app.grid },
        horzLines: { color: palette.grid, visible: app.grid },
      },
      crosshair: {
        vertLine: { color: palette.cross, labelBackgroundColor: "#1f6feb", visible: tool !== "cursor", labelVisible: true },
        horzLine: { color: palette.cross, labelBackgroundColor: "#1f6feb", visible: tool !== "cursor", labelVisible: true },
      },
      localization: { timeFormatter: (t: Time) => tz.time(t as number) },
      timeScale: { tickMarkFormatter: (t: Time, type: number) => tz.tick(t as number, type) },
    });
    dirtyRef.current = true;
  }, [palette, app.grid, app.timezone, tool]);

  /* ----- data loading ----- */
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDataState((s) => ({ ...s, loading: true, error: null }));
    (async () => {
      let candles: Candle[] | null = null;
      let source: "LIVE" | "DEMO" = "DEMO";
      let error: string | null = null;
      if (inst.binance) {
        try {
          const r = await fetch(`/api/market/candles?symbol=${chart.symbol}&tf=${chart.tf}`, { cache: "no-store" });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const j = (await r.json()) as { candles?: Candle[] };
          if (j.candles?.length) {
            candles = j.candles;
            source = "LIVE";
          }
        } catch {
          error = "Genuine feed unavailable — showing simulated DEMO data";
        }
      }
      if (!candles) {
        const q = quotesRef.current[chart.symbol];
        candles = generateDemoCandles(chart.symbol, chart.tf, 1200, (q.bid + q.ask) / 2, Date.now() / 1000);
      }
      if (cancelled) return;
      candlesRef.current = candles;
      sourceRef.current = source;
      loadedKey.current = `${chart.symbol}|${chart.tf}`;
      setDataState({ loading: false, source, error });
      setDataVersion((v) => v + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [chart.symbol, chart.tf, hydrated, inst.binance]);

  /* ----- main series + volume ----- */
  const mainData = useCallback(
    (type: ChartState["type"], c: Candle[]) => {
      if (type === "line" || type === "area") return c.map((x) => ({ time: x.time as Time, value: x.close }));
      const src = type === "heikin" ? toHeikinAshi(c) : c;
      return src.map((x) => ({ time: x.time as Time, open: x.open, high: x.high, low: x.low, close: x.close }));
    },
    [],
  );

  const mainOptions = useCallback(
    (type: ChartState["type"]) => {
      const common = { priceLineVisible: app.priceLine, lastValueVisible: true, priceLineColor: palette.cross };
      if (type === "line") return { ...common, color: palette.accent, lineWidth: 2 };
      if (type === "area")
        return { ...common, lineColor: palette.accent, topColor: rgba(palette.accent, 0.35), bottomColor: rgba(palette.accent, 0.02), lineWidth: 2 };
      if (type === "bars") return { ...common, upColor: app.up, downColor: app.down, thinBars: false };
      return {
        ...common,
        upColor: app.up,
        downColor: app.down,
        borderUpColor: app.up,
        borderDownColor: app.down,
        wickUpColor: app.up,
        wickDownColor: app.down,
      };
    },
    [app.priceLine, app.up, app.down, palette.cross, palette.accent],
  );

  useEffect(() => {
    const ch = chartRef.current;
    const c = candlesRef.current;
    if (!ch || !c.length) return;
    if (mainRef.current && mainTypeRef.current !== chart.type) {
      ch.removeSeries(mainRef.current);
      mainRef.current = null;
    }
    if (!mainRef.current) {
      const def = chart.type === "line" ? LineSeries : chart.type === "area" ? AreaSeries : chart.type === "bars" ? BarSeries : CandlestickSeries;
      mainRef.current = ch.addSeries(def as never, mainOptions(chart.type) as never, 0) as ISeriesApi<SeriesType>;
      mainTypeRef.current = chart.type;
      // keep main series at the bottom of the z-order stack of pane 0
    }
    mainRef.current.setData(mainData(chart.type, c) as never);
    mainRef.current.applyOptions({ priceFormat: { type: "price", precision: inst.digits, minMove: Math.pow(10, -inst.digits) } } as never);
    if (lastFitVersion.current !== dataVersion) {
      lastFitVersion.current = dataVersion;
      const n = c.length;
      ch.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 130), to: n + 10 });
    }
    dirtyRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion, chart.type]);

  useEffect(() => {
    mainRef.current?.applyOptions(mainOptions(chart.type) as never);
  }, [mainOptions, chart.type, dataVersion]);

  useEffect(() => {
    const ch = chartRef.current;
    const c = candlesRef.current;
    if (!ch || !c.length) return;
    if (!app.showVolume) {
      if (volRef.current) {
        ch.removeSeries(volRef.current);
        volRef.current = null;
      }
      return;
    }
    if (!volRef.current) {
      volRef.current = ch.addSeries(
        HistogramSeries,
        { priceFormat: { type: "volume" }, priceScaleId: "vol", lastValueVisible: false, priceLineVisible: false },
        0,
      ) as ISeriesApi<SeriesType>;
      ch.priceScale("vol").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    }
    volRef.current.setData(
      c.map((x) => ({
        time: x.time as Time,
        value: x.volume,
        color: x.close >= x.open ? rgba(app.up, 0.35) : rgba(app.down, 0.35),
      })) as never,
    );
  }, [app.showVolume, app.up, app.down, dataVersion]);

  /* ----- indicators ----- */
  const indColors = useCallback((i: IndicatorInstance, idx: number) => i.colors[idx] ?? "#4aa3ff", []);

  const buildIndicators = useCallback(() => {
    const ch = chartRef.current;
    const c = candlesRef.current;
    if (!ch) return;
    for (const e of indRef.current) for (const s of e.series) ch.removeSeries(s);
    indRef.current = [];
    if (!c.length) return;
    let pane = 1;
    for (const ins of chart.indicators) {
      const def = INDICATOR_MAP[ins.type];
      if (!def || !ins.visible) continue;
      const result = def.compute(c, ins.params);
      const paneIdx = def.overlay ? 0 : pane++;
      const volFmt = ["volume", "obv", "ad"].includes(ins.type);
      const series = result.series.map((s) => {
        const color = indColors(ins, s.colorIdx);
        let api: ISeriesApi<SeriesType>;
        if (s.kind === "hist") {
          api = ch.addSeries(
            HistogramSeries,
            { color, priceLineVisible: false, lastValueVisible: false, priceFormat: volFmt ? { type: "volume" } : { type: "price", precision: 5, minMove: 0.00001 } },
            paneIdx,
          ) as ISeriesApi<SeriesType>;
        } else {
          api = ch.addSeries(
            LineSeries,
            {
              color,
              lineWidth: (s.width ?? 1.5) as 1 | 2 | 3 | 4,
              lineStyle: s.dashed ? LineStyle.Dashed : LineStyle.Solid,
              lineVisible: s.kind !== "dots",
              pointMarkersVisible: s.kind === "dots",
              pointMarkersRadius: 2,
              priceLineVisible: false,
              lastValueVisible: !def.overlay,
              crosshairMarkerVisible: false,
              title: "",
              priceFormat: volFmt ? { type: "volume" } : undefined,
            } as never,
            paneIdx,
          ) as ISeriesApi<SeriesType>;
        }
        api.setData(toIndData(s, c, secRef.current).map((p) => ({ time: p.time as Time, value: p.value, ...(p.color ? { color: p.color } : {}) })) as never);
        return api;
      });
      if (!def.overlay && result.levels) {
        for (const lv of result.levels) {
          series[0]?.createPriceLine({ price: lv, color: palette.cross, lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: "" });
        }
      }
      indRef.current.push({ inst: ins, series, result });
    }
    ch.panes().forEach((p, i) => p.setStretchFactor(i === 0 ? 4 : 1.1));
    dirtyRef.current = true;
  }, [chart.indicators, indColors, palette.cross]);

  useEffect(() => {
    buildIndicators();
  }, [buildIndicators, dataVersion]);

  const refreshIndicators = useCallback(() => {
    const c = candlesRef.current;
    for (const e of indRef.current) {
      const def = INDICATOR_MAP[e.inst.type];
      if (!def) continue;
      const result = def.compute(c, e.inst.params);
      e.result = result;
      result.series.forEach((s, i) => {
        e.series[i]?.setData(toIndData(s, c, secRef.current).map((p) => ({ time: p.time as Time, value: p.value, ...(p.color ? { color: p.color } : {}) })) as never);
      });
    }
  }, []);

  /* ----- SMC ----- */
  const smcKey = JSON.stringify(chart.smc);
  const refreshSmc = useCallback(() => {
    smcRef.current = detectSmc(candlesRef.current, secRef.current, chart.smc);
    dirtyRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smcKey]);
  useEffect(() => {
    refreshSmc();
  }, [refreshSmc, dataVersion]);

  /* ----- live tick updates ----- */
  const q = quotes[chart.symbol] ?? quotes[inst.symbol];
  const lastSmc = useRef(0);
  useEffect(() => {
    const c = candlesRef.current;
    const s = mainRef.current;
    if (!s || !c.length || !q || dataState.loading) return;
    if (loadedKey.current !== `${chart.symbol}|${chart.tf}`) return;
    if (q.source !== sourceRef.current) return; // never mix genuine data with simulated ticks
    const price = q.bid;
    const bucket = Math.floor(Date.now() / 1000 / sec) * sec;
    const last = c[c.length - 1];
    if (bucket > last.time) {
      c.push({ time: bucket, open: last.close, high: Math.max(last.close, price), low: Math.min(last.close, price), close: price, volume: 1 });
    } else {
      last.high = Math.max(last.high, price);
      last.low = Math.min(last.low, price);
      last.close = price;
      last.volume += 1;
    }
    const nl = c[c.length - 1];
    const data = chart.type === "line" || chart.type === "area" ? { time: nl.time as Time, value: nl.close } : null;
    if (data) s.update(data as never);
    else {
      const arr = chart.type === "heikin" ? toHeikinAshi(c) : [nl];
      const t = arr[arr.length - 1];
      s.update({ time: t.time as Time, open: t.open, high: t.high, low: t.low, close: t.close } as never);
    }
    volRef.current?.update({ time: nl.time as Time, value: nl.volume, color: nl.close >= nl.open ? rgba(app.up, 0.35) : rgba(app.down, 0.35) } as never);
    refreshIndicators();
    if (Date.now() - lastSmc.current > 4000) {
      lastSmc.current = Date.now();
      refreshSmc();
    }
    dirtyRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  /* ----- overlay canvas ----- */
  useEffect(() => {
    let raf = 0;
    let lastSig = "";

    const mapper = (W: number, H: number): Mapper | null => {
      const ch = chartRef.current;
      const main = mainRef.current;
      if (!ch || !main) return null;
      const c = candlesRef.current;
      const ts = ch.timeScale();
      const s = secRef.current;
      return {
        x: (t) => ts.logicalToCoordinate(logicalOfTime(c, t, s) as never) ?? NaN,
        y: (p) => main.priceToCoordinate(p) ?? NaN,
        logical: (t) => logicalOfTime(c, t, s),
        width: W,
        height: H,
        digits: digitsRef.current,
        barSec: s,
      };
    };

    const draw = () => {
      const ch = chartRef.current;
      const main = mainRef.current;
      const cv = canvasRef.current;
      const host = hostRef.current;
      if (!ch || !main || !cv || !host) return;
      const dpr = window.devicePixelRatio || 1;
      const W = host.clientWidth;
      const H = host.clientHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const plotW = W - ch.priceScale("right").width();
      const paneH = ch.paneSize(0).height;
      const m = mapper(plotW, paneH);
      if (!m) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotW, paneH);
      ctx.clip();

      /* indicator fills */
      for (const e of indRef.current) {
        const c = candlesRef.current;
        for (const f of e.result.fills ?? []) {
          const A = e.result.series[f.a];
          const B = e.result.series[f.b];
          if (!A || !B) continue;
          const sh = A.shift ?? 0;
          const range = ch.timeScale().getVisibleLogicalRange();
          if (!range) continue;
          const from = Math.max(0, Math.floor(range.from) - sh - 1);
          const to = Math.min(A.values.length - 1, Math.ceil(range.to) - sh + 1);
          let prevX = NaN;
          let prevYA = NaN;
          let prevYB = NaN;
          let prevUp = true;
          for (let i = from; i <= to; i++) {
            const a = A.values[i];
            const b = B.values[i];
            if (a === null || b === null) {
              prevX = NaN;
              continue;
            }
            const x = ch.timeScale().logicalToCoordinate((i + sh) as never);
            const ya = main.priceToCoordinate(a);
            const yb = main.priceToCoordinate(b);
            if (x === null || ya === null || yb === null) continue;
            const up = a >= b;
            if (!Number.isNaN(prevX)) {
              ctx.beginPath();
              ctx.moveTo(prevX, prevYA);
              ctx.lineTo(x, ya);
              ctx.lineTo(x, yb);
              ctx.lineTo(prevX, prevYB);
              ctx.closePath();
              ctx.fillStyle = prevUp ? f.up : f.down;
              ctx.fill();
            }
            prevX = x;
            prevYA = ya;
            prevYB = yb;
            prevUp = up;
          }
          void c;
        }
      }

      /* SMC (auto-detected: dashed + italic + AUTO) */
      for (const it of smcRef.current) {
        const x1 = m.x(it.t1);
        const x2 = it.t2 === null ? plotW : m.x(it.t2);
        const y1 = m.y(it.p1);
        const y2 = m.y(it.p2);
        if (![x1, x2, y1, y2].every(Number.isFinite)) continue;
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.font = "italic 10px ui-monospace, monospace";
        ctx.textBaseline = "middle";
        if (it.kind === "zone") {
          ctx.fillStyle = rgba(it.color, 0.13);
          ctx.strokeStyle = rgba(it.color, 0.7);
          ctx.lineWidth = 1;
          ctx.fillRect(x1, Math.min(y1, y2), x2 - x1, Math.abs(y2 - y1));
          ctx.strokeRect(x1, Math.min(y1, y2), x2 - x1, Math.abs(y2 - y1));
          ctx.fillStyle = it.color;
          ctx.textAlign = "left";
          ctx.fillText(`${it.label} ᵃᵘᵗᵒ`, x1 + 4, Math.min(y1, y2) + 9);
        } else if (it.kind === "line") {
          ctx.strokeStyle = rgba(it.color, 0.85);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.fillStyle = it.color;
          ctx.textAlign = "center";
          const mx = it.t2 === null ? Math.min(plotW - 40, x1 + 40) : (x1 + x2) / 2;
          ctx.fillText(`${it.label}ᵃᵘᵗᵒ`, mx, y1 - 7);
        } else {
          ctx.setLineDash([]);
          ctx.fillStyle = it.color;
          const dir = it.dir ?? 1;
          const ty = y1 - dir * 10;
          ctx.beginPath();
          ctx.moveTo(x1, y1 - dir * 4);
          ctx.lineTo(x1 - 4, ty);
          ctx.lineTo(x1 + 4, ty);
          ctx.closePath();
          ctx.fill();
          ctx.textAlign = "center";
          ctx.fillText(it.label, x1, ty - dir * 8);
        }
        ctx.restore();
      }

      /* manual drawings */
      geoRef.current.clear();
      for (const d of drawingsRef.current) {
        if (d.hidden) continue;
        const sel = d.id === selectedRef.current;
        const hv = d.id === hoverIdRef.current && !sel;
        const dd = hv ? { ...d, width: d.width + 1 } : d;
        const g = renderDrawing(ctx, dd, m, sel);
        if (g) geoRef.current.set(d.id, g);
      }
      const draft = draftRef.current;
      if (draft) renderDrawing(ctx, draft.drawing, m, true);
      ctx.restore();
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const ch = chartRef.current;
      const main = mainRef.current;
      const host = hostRef.current;
      if (!ch || !main || !host) return;
      const c = candlesRef.current;
      const lastClose = c.length ? c[c.length - 1].close : 1;
      const r = ch.timeScale().getVisibleLogicalRange();
      const sig = [
        host.clientWidth,
        host.clientHeight,
        r?.from.toFixed(3),
        r?.to.toFixed(3),
        main.priceToCoordinate(lastClose),
        main.priceToCoordinate(lastClose * 1.37),
        ch.priceScale("right").width(),
        indRef.current.length,
      ].join("|");
      if (sig !== lastSig || dirtyRef.current) {
        lastSig = sig;
        dirtyRef.current = false;
        draw();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ----- pointer interaction: drawing tools, selection, dragging ----- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const rel = (cx: number, cy: number) => {
      const r = host.getBoundingClientRect();
      return { x: cx - r.left, y: cy - r.top };
    };
    const plot = () => {
      const ch = chartRef.current;
      if (!ch) return { w: 0, h: 0 };
      return { w: host.clientWidth - ch.priceScale("right").width(), h: ch.paneSize(0).height };
    };
    const inPlot = (x: number, y: number) => {
      const p = plot();
      return x >= 0 && y >= 0 && x < p.w && y < p.h;
    };
    const toData = (x: number, y: number): DPoint | null => {
      const ch = chartRef.current;
      const main = mainRef.current;
      if (!ch || !main) return null;
      const l = ch.timeScale().coordinateToLogical(x);
      const pr = main.coordinateToPrice(y);
      if (l === null || pr === null) return null;
      return { t: timeOfLogical(candlesRef.current, l as number, secRef.current), p: pr as number };
    };
    const toScreen = (pt: DPoint) => {
      const ch = chartRef.current;
      const main = mainRef.current;
      if (!ch || !main) return null;
      const x = ch.timeScale().logicalToCoordinate(logicalOfTime(candlesRef.current, pt.t, secRef.current) as never);
      const y = main.priceToCoordinate(pt.p);
      if (x === null || y === null) return null;
      return { x: x as number, y: y as number };
    };

    const hitTest = (x: number, y: number, touch: boolean): { id: string; mode: "handle" | "body"; idx: number } | null => {
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (!ctx) return null;
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const list = drawingsRef.current;
      const hr = touch ? 16 : 10;
      // handles of the selected drawing first
      const selG = selectedRef.current ? geoRef.current.get(selectedRef.current) : null;
      if (selG && selectedRef.current) {
        for (let i = 0; i < selG.handles.length; i++) {
          if (Math.hypot(selG.handles[i].x - x, selG.handles[i].y - y) <= hr) return { id: selectedRef.current, mode: "handle", idx: i };
        }
      }
      for (let k = list.length - 1; k >= 0; k--) {
        const d = list[k];
        if (d.hidden) continue;
        const g = geoRef.current.get(d.id);
        if (!g) continue;
        ctx.lineWidth = touch ? 18 : 10;
        if (ctx.isPointInStroke(g.path, x * dpr, y * dpr) || (g.fillPath && ctx.isPointInPath(g.fillPath, x * dpr, y * dpr))) {
          return { id: d.id, mode: "body", idx: -1 };
        }
      }
      return null;
    };

    const defaultsForPositionTool = (type: "long" | "short", pt: DPoint): DPoint[] => {
      const main = mainRef.current;
      const h = plot().h;
      const top = main?.coordinateToPrice(0) ?? pt.p * 1.01;
      const bot = main?.coordinateToPrice(h) ?? pt.p * 0.99;
      const risk = Math.abs((top as number) - (bot as number)) * 0.07 || pt.p * 0.005;
      const ch = chartRef.current;
      const l = ch?.timeScale().coordinateToLogical(0) ?? 0;
      void l;
      const t1 = pt.t + secRef.current * 25;
      const dirn = type === "long" ? 1 : -1;
      return [pt, { t: t1, p: pt.p + dirn * risk * 1.8 }, { t: t1, p: pt.p - dirn * risk }];
    };

    const finalize = (d: Drawing) => {
      setDstate((s) => ({ symbol: s.symbol, list: [...s.list, d] }));
      setSelectedId(d.id);
      draftRef.current = null;
      if (!keepRef.current) setTool("cursor");
      dirtyRef.current = true;
    };

    const shouldIntercept = (x: number, y: number, touch: boolean) => {
      if (!inPlot(x, y)) return false;
      if (toolRef.current !== "cursor" && toolRef.current !== "crosshair") return true;
      return !!hitTest(x, y, touch);
    };

    const handleDown = (cx: number, cy: number, touch: boolean, ev: Event) => {
      const { x, y } = rel(cx, cy);
      if (!inPlot(x, y)) return;
      const t = toolRef.current;
      const def = TOOL_MAP[t];
      if (def && def.points !== 0) {
        ev.preventDefault();
        ev.stopPropagation();
        const pt = toData(x, y);
        if (!pt) return;
        const type = t as DrawType;
        if (def.points === -1) {
          draftRef.current = { drawing: newDrawing(type, [pt], colorRef.current), placed: 1, need: 0, startX: x, startY: y, down: true, brush: true };
          return;
        }
        if (def.points === 1) {
          const d = newDrawing(type, type === "long" || type === "short" ? defaultsForPositionTool(type, pt) : [pt], colorRef.current);
          if (type === "text") {
            const txt = window.prompt("Text", "Note");
            if (txt === null) return;
            d.text = txt || "Note";
          }
          finalize(d);
          return;
        }
        let dr = draftRef.current;
        if (!dr) {
          dr = { drawing: newDrawing(type, Array(def.points).fill(pt), colorRef.current), placed: 1, need: def.points, startX: x, startY: y, down: true };
          draftRef.current = dr;
        } else {
          dr.placed++;
          for (let i = dr.placed - 1; i < dr.need; i++) dr.drawing.points[i] = pt;
          dr.startX = x;
          dr.startY = y;
          dr.down = true;
          if (dr.placed >= dr.need) finalize(dr.drawing);
        }
        dirtyRef.current = true;
        return;
      }
      // cursor / crosshair: select + drag existing drawings
      const hit = hitTest(x, y, touch);
      if (hit) {
        ev.preventDefault();
        ev.stopPropagation();
        setSelectedId(hit.id);
        selectedRef.current = hit.id;
        const d = drawingsRef.current.find((q) => q.id === hit.id);
        if (d && !d.locked) {
          dragRef.current = { id: d.id, mode: hit.mode, idx: hit.idx, startX: x, startY: y, orig: d.points.map((p) => ({ ...p })), moved: false };
        }
        dirtyRef.current = true;
      } else if (selectedRef.current) {
        setSelectedId(null);
        dirtyRef.current = true;
      }
    };

    const handleMove = (cx: number, cy: number, ev: Event | null) => {
      const { x, y } = rel(cx, cy);
      const dr = draftRef.current;
      if (dr) {
        const pt = toData(x, y);
        if (!pt) return;
        if (dr.brush) {
          const last = dr.drawing.points[dr.drawing.points.length - 1];
          const ls = toScreen(last);
          if (!ls || Math.hypot(ls.x - x, ls.y - y) > 2.5) dr.drawing.points.push(pt);
        } else {
          for (let i = dr.placed; i < dr.need; i++) dr.drawing.points[i] = pt;
        }
        dirtyRef.current = true;
        ev?.cancelable && ev.preventDefault();
        return;
      }
      const dg = dragRef.current;
      if (dg) {
        ev?.cancelable && ev.preventDefault();
        if (Math.hypot(x - dg.startX, y - dg.startY) > 2) dg.moved = true;
        const nextPts: DPoint[] = dg.orig.map((p) => ({ ...p }));
        const d = drawingsRef.current.find((q) => q.id === dg.id);
        if (!d) return;
        if (dg.mode === "handle") {
          const pt = toData(x, y);
          if (!pt) return;
          if (d.type === "hline") nextPts[0] = { t: dg.orig[0].t, p: pt.p };
          else if (d.type === "vline") nextPts[0] = { t: pt.t, p: dg.orig[0].p };
          else if ((d.type === "long" || d.type === "short") && dg.idx === 2) {
            nextPts[2] = { t: dg.orig[1].t, p: pt.p };
            nextPts[1] = { ...dg.orig[1] };
          } else if ((d.type === "long" || d.type === "short") && dg.idx === 1) {
            nextPts[1] = pt;
            nextPts[2] = { t: pt.t, p: dg.orig[2].p };
          } else nextPts[dg.idx] = pt;
        } else {
          const dx = x - dg.startX;
          const dy = y - dg.startY;
          for (let i = 0; i < nextPts.length; i++) {
            const s = toScreen(dg.orig[i]);
            if (!s) return;
            const np = toData(s.x + dx, s.y + dy);
            if (!np) return;
            nextPts[i] = np;
          }
        }
        setDstate((s) => ({ symbol: s.symbol, list: s.list.map((q) => (q.id === dg.id ? { ...q, points: nextPts } : q)) }));
        return;
      }
    };

    const handleUp = (cx: number, cy: number) => {
      const { x, y } = rel(cx, cy);
      const dr = draftRef.current;
      if (dr && dr.down) {
        dr.down = false;
        if (dr.brush) {
          if (dr.drawing.points.length > 2) finalize(dr.drawing);
          else draftRef.current = null;
          dirtyRef.current = true;
        } else if (dr.placed === 1 && Math.hypot(x - dr.startX, y - dr.startY) > 8) {
          const pt = toData(x, y);
          if (pt) {
            dr.placed = 2;
            for (let i = 1; i < dr.need; i++) dr.drawing.points[i] = pt;
            if (dr.placed >= dr.need) finalize(dr.drawing);
          }
        }
      }
      dragRef.current = null;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      handleDown(e.clientX, e.clientY, false, e);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const { x, y } = rel(e.clientX, e.clientY);
      if (shouldIntercept(x, y, e.pointerType === "touch")) e.stopPropagation();
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      handleDown(e.touches[0].clientX, e.touches[0].clientY, true, e);
    };
    const onWinMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY, e);
    const onWinMouseUp = (e: MouseEvent) => handleUp(e.clientX, e.clientY);
    const onWinTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && (draftRef.current || dragRef.current)) handleMove(e.touches[0].clientX, e.touches[0].clientY, e);
    };
    const onWinTouchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (t) handleUp(t.clientX, t.clientY);
    };
    const onHover = (e: MouseEvent) => {
      if (dragRef.current || draftRef.current) return;
      const { x, y } = rel(e.clientX, e.clientY);
      const h = toolRef.current === "cursor" || toolRef.current === "crosshair" ? hitTest(x, y, false) : null;
      const id = h?.id ?? null;
      if (id !== hoverIdRef.current) {
        hoverIdRef.current = id;
        dirtyRef.current = true;
        host.style.cursor = id ? "pointer" : "";
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement | null;
      if (tgt && ["INPUT", "TEXTAREA", "SELECT"].includes(tgt.tagName)) return;
      if (!host.matches(":hover") && !host.contains(document.activeElement)) return;
      if (e.key === "Escape") {
        draftRef.current = null;
        setTool("cursor");
        setSelectedId(null);
        dirtyRef.current = true;
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedRef.current) {
        const id = selectedRef.current;
        setDstate((s) => ({ symbol: s.symbol, list: s.list.filter((d) => d.id !== id || d.locked) }));
        setSelectedId(null);
      }
    };

    host.addEventListener("pointerdown", onPointerDown, { capture: true });
    host.addEventListener("mousedown", onMouseDown, { capture: true });
    host.addEventListener("touchstart", onTouchStart, { capture: true, passive: false });
    host.addEventListener("mousemove", onHover);
    window.addEventListener("mousemove", onWinMouseMove);
    window.addEventListener("mouseup", onWinMouseUp);
    window.addEventListener("touchmove", onWinTouchMove, { passive: false });
    window.addEventListener("touchend", onWinTouchEnd);
    window.addEventListener("keydown", onKey);
    return () => {
      host.removeEventListener("pointerdown", onPointerDown, { capture: true });
      host.removeEventListener("mousedown", onMouseDown, { capture: true });
      host.removeEventListener("touchstart", onTouchStart, { capture: true });
      host.removeEventListener("mousemove", onHover);
      window.removeEventListener("mousemove", onWinMouseMove);
      window.removeEventListener("mouseup", onWinMouseUp);
      window.removeEventListener("touchmove", onWinTouchMove);
      window.removeEventListener("touchend", onWinTouchEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (tool === "cursor" || tool === "crosshair") draftRef.current = null;
  }, [tool]);

  /* ----- fullscreen ----- */
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFull = () => {
    if (!full) {
      setFull(true);
      wrapRef.current?.requestFullscreen?.().catch(() => undefined);
    } else {
      setFull(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    }
  };

  /* ----- selected drawing helpers ----- */
  const selected = drawings.find((d) => d.id === selectedId) ?? null;
  const updateDrawing = (id: string, patch: Partial<Drawing>) => {
    if (patch.color) colorRef.current = patch.color;
    setDrawings((l) => l.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };
  const deleteDrawing = (id: string) => {
    setDrawings((l) => l.filter((d) => d.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const source = dataState.source;
  const shownOhlc = hover ?? (candlesRef.current.length ? (() => {
    const l = candlesRef.current[candlesRef.current.length - 1];
    return { o: l.open, h: l.high, l: l.low, c: l.close };
  })() : null);
  const up = shownOhlc ? shownOhlc.c >= shownOhlc.o : true;

  return (
    <div
      ref={wrapRef}
      onMouseDown={onActivate}
      onTouchStart={onActivate}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-panel ${full ? "fixed inset-0 z-[90]" : "h-full"} ${active ? "ring-1 ring-inset ring-accent/60" : ""}`}
    >
      <ChartToolbar
        chart={chart}
        onChange={(patch) => updateChart(chart.id, patch)}
        onOpenIndicators={() => setShowInd(true)}
        onFullscreen={toggleFull}
        isFull={full}
        onClose={onClose}
        source={source}
        loading={dataState.loading}
      />
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <DrawingToolbar
          tool={tool}
          setTool={setTool}
          keepTool={keepTool}
          setKeepTool={setKeepTool}
          drawings={drawings}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onUpdate={updateDrawing}
          onDelete={deleteDrawing}
          onClearAll={() => {
            if (drawings.length && window.confirm(`Delete all ${drawings.length} drawings on ${chart.symbol}?`)) {
              setDrawings(() => []);
              setSelectedId(null);
            }
          }}
        />
        <div className="relative min-h-0 min-w-0 flex-1">
          <div ref={hostRef} className="absolute inset-0 touch-pan-y" />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-[5]" />

          {/* legend */}
          <div className="pointer-events-none absolute left-2 top-1.5 z-10 max-w-[75%] text-[11px] leading-tight">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
              <span className="font-semibold text-fg">{chart.symbol}</span>
              <span className="text-muted">{chart.tf}</span>
              <span className="hidden text-muted sm:inline">{inst.description}</span>
              {shownOhlc && (
                <span className={up ? "text-up" : "text-down"}>
                  O {shownOhlc.o.toFixed(inst.digits)} H {shownOhlc.h.toFixed(inst.digits)} L {shownOhlc.l.toFixed(inst.digits)} C {shownOhlc.c.toFixed(inst.digits)}
                </span>
              )}
            </div>
            {chart.indicators.length > 0 && (
              <div className="pointer-events-auto mt-0.5 flex flex-wrap gap-1">
                {chart.indicators.map((i) => (
                  <span
                    key={i.id}
                    className={`inline-flex items-center gap-1 rounded bg-panel2/80 px-1.5 py-0.5 font-mono text-[10px] ${i.visible ? "text-fg" : "text-muted line-through"}`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: i.colors[0] }} />
                    {indicatorLabel(i)}
                  </span>
                ))}
              </div>
            )}
            {Object.values(chart.smc).some(Boolean) && (
              <div className="mt-0.5 inline-block rounded border border-dashed border-amber-400/60 bg-panel2/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                SMC · AUTO-DETECTED (dashed) · manual drawings are solid
              </div>
            )}
          </div>

          {/* data source badge */}
          <div className="pointer-events-none absolute right-16 top-1.5 z-10 flex flex-col items-end gap-1 text-[10px] font-semibold">
            {!online ? (
              <span className="rounded bg-down/20 px-2 py-0.5 text-down">OFFLINE · data may be stale</span>
            ) : source === "LIVE" ? (
              <span className="rounded bg-up/15 px-2 py-0.5 text-up">● LIVE · Binance public feed (not a broker feed)</span>
            ) : (
              <span className="rounded bg-amber-400/15 px-2 py-0.5 text-amber-400">DEMO · SIMULATED DATA — NOT LIVE PRICES</span>
            )}
          </div>

          {dataState.loading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-panel/60 text-sm text-muted">
              <span className="animate-pulse">Loading {chart.symbol} {chart.tf}…</span>
            </div>
          )}
          {dataState.error && !dataState.loading && (
            <div className="absolute bottom-8 left-2 z-10 rounded border border-amber-400/40 bg-panel/90 px-2 py-1 text-[11px] text-amber-400">
              {dataState.error}
            </div>
          )}

          {selected && (
            <SelectedDrawingBar
              d={selected}
              onUpdate={(p) => updateDrawing(selected.id, p)}
              onDelete={() => deleteDrawing(selected.id)}
              onClose={() => setSelectedId(null)}
              onAlert={
                selected.type === "hline"
                  ? () => {
                      const price = selected.points[0].p;
                      const mid = (q.bid + q.ask) / 2;
                      addAlert({ symbol: chart.symbol, condition: price >= mid ? "above" : "below", price: Number(price.toFixed(inst.digits)), note: "From drawing" });
                      toast(`Drawing alert created at ${price.toFixed(inst.digits)}`, "success");
                      log(`Drawing alert created: ${chart.symbol} @ ${price.toFixed(inst.digits)}`, "info");
                    }
                  : undefined
              }
            />
          )}
        </div>
      </div>
      {showInd && (
        <IndicatorDialog
          indicators={chart.indicators}
          onChange={(indicators) => updateChart(chart.id, { indicators })}
          onClose={() => setShowInd(false)}
        />
      )}
    </div>
  );
}
