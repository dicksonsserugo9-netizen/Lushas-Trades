export type ToolId =
  | "cursor"
  | "crosshair"
  | "trendline"
  | "hline"
  | "vline"
  | "ray"
  | "extended"
  | "channel"
  | "fibret"
  | "fibext"
  | "fibfan"
  | "fibtime"
  | "rect"
  | "triangle"
  | "ellipse"
  | "brush"
  | "arrow"
  | "text"
  | "pricelabel"
  | "long"
  | "short"
  | "measure";

export type DrawType = Exclude<ToolId, "cursor" | "crosshair">;

export interface DPoint {
  t: number;
  p: number;
}

export interface Drawing {
  id: string;
  type: DrawType;
  points: DPoint[];
  color: string;
  width: number;
  dashed?: boolean;
  text?: string;
  locked: boolean;
  hidden: boolean;
}

export interface ToolDef {
  id: ToolId;
  label: string;
  group: "Pointer" | "Lines" | "Fibonacci" | "Shapes" | "Annotations" | "Trade";
  /** number of points to place; 0 = no drawing, -1 = freehand */
  points: number;
  /** svg inner markup, 24x24 viewBox, stroke based */
  icon: string;
}

export const TOOLS: ToolDef[] = [
  { id: "cursor", label: "Cursor", group: "Pointer", points: 0, icon: '<path d="M5 3l14 8-6 2-3 6z"/>' },
  { id: "crosshair", label: "Crosshair", group: "Pointer", points: 0, icon: '<path d="M12 3v18M3 12h18"/>' },
  { id: "trendline", label: "Trendline", group: "Lines", points: 2, icon: '<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/>' },
  { id: "hline", label: "Horizontal line", group: "Lines", points: 1, icon: '<path d="M3 12h18"/>' },
  { id: "vline", label: "Vertical line", group: "Lines", points: 1, icon: '<path d="M12 3v18"/>' },
  { id: "ray", label: "Ray", group: "Lines", points: 2, icon: '<path d="M4 18L21 6"/><circle cx="4" cy="18" r="1.6"/>' },
  { id: "extended", label: "Extended line", group: "Lines", points: 2, icon: '<path d="M2 20L22 4"/><circle cx="9" cy="15" r="1.6"/><circle cx="16" cy="9.5" r="1.6"/>' },
  { id: "channel", label: "Parallel channel", group: "Lines", points: 3, icon: '<path d="M3 16L20 6M3 22L20 12"/>' },
  { id: "fibret", label: "Fibonacci retracement", group: "Fibonacci", points: 2, icon: '<path d="M3 5h18M3 10h18M3 15h18M3 20h18"/>' },
  { id: "fibext", label: "Fibonacci extension", group: "Fibonacci", points: 3, icon: '<path d="M3 20l5-9 4 5 9-12M12 6h9M12 11h9"/>' },
  { id: "fibfan", label: "Fibonacci fan", group: "Fibonacci", points: 2, icon: '<path d="M4 20L21 5M4 20L21 11M4 20L21 17"/>' },
  { id: "fibtime", label: "Fibonacci time zones", group: "Fibonacci", points: 2, icon: '<path d="M4 4v16M8 4v16M14 4v16M22 4v16"/>' },
  { id: "rect", label: "Rectangle", group: "Shapes", points: 2, icon: '<rect x="4" y="6" width="16" height="12" rx="1"/>' },
  { id: "triangle", label: "Triangle", group: "Shapes", points: 3, icon: '<path d="M4 19L12 5l8 14z"/>' },
  { id: "ellipse", label: "Ellipse", group: "Shapes", points: 2, icon: '<ellipse cx="12" cy="12" rx="9" ry="6"/>' },
  { id: "brush", label: "Brush", group: "Shapes", points: -1, icon: '<path d="M4 18c4-2 4-10 8-8s2 8 8 2"/>' },
  { id: "arrow", label: "Arrow", group: "Annotations", points: 2, icon: '<path d="M4 20L19 5M10 5h9v9"/>' },
  { id: "text", label: "Text", group: "Annotations", points: 1, icon: '<path d="M5 6h14M12 6v13M9 19h6"/>' },
  { id: "pricelabel", label: "Price label", group: "Annotations", points: 1, icon: '<path d="M3 8h14l4 4-4 4H3z"/>' },
  { id: "long", label: "Long position", group: "Trade", points: 1, icon: '<path d="M4 4h16v8H4zM4 12h16v8H4z"/>' },
  { id: "short", label: "Short position", group: "Trade", points: 1, icon: '<path d="M4 4h16v8H4zM4 12h16v8H4z" stroke-dasharray="2 2"/>' },
  { id: "measure", label: "Measure", group: "Trade", points: 2, icon: '<path d="M3 17L17 3l4 4L7 21zM8 12l2 2M11 9l2 2M14 6l2 2"/>' },
];

export const TOOL_MAP: Record<string, ToolDef> = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

export const DRAWING_COLORS = ["#4aa3ff", "#f5a623", "#26a69a", "#ef5350", "#b388ff", "#e0e0e0", "#ffee58", "#ff7043"];

export function newDrawing(type: DrawType, points: DPoint[], color: string): Drawing {
  return {
    id: `d-${Math.random().toString(36).slice(2, 9)}`,
    type,
    points,
    color,
    width: 1.6,
    locked: false,
    hidden: false,
  };
}

/* ------------------------------- rendering ------------------------------- */

export interface Mapper {
  x: (t: number) => number;
  y: (p: number) => number;
  /** logical bar index of a time (fractional) */
  logical: (t: number) => number;
  width: number;
  height: number;
  digits: number;
  barSec: number;
}

export interface Geo {
  path: Path2D;
  fillPath?: Path2D;
  handles: { x: number; y: number }[];
}

export function rgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

const FIB_RET = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_EXT = [0, 0.618, 1, 1.272, 1.618, 2, 2.618];
const FIB_FAN = [0.382, 0.5, 0.618];
const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21];

function fmtDuration(sec: number): string {
  const s = Math.abs(sec);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [d ? `${d}d` : "", h ? `${h}h` : "", m || (!d && !h) ? `${m}m` : ""].filter(Boolean).join(" ");
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign = "left") {
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function boxLabel(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, color: string): Path2D {
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 14;
  const h = lines.length * 15 + 8;
  const path = new Path2D();
  path.roundRect(x, y, w, h, 4);
  ctx.fillStyle = rgba(color, 0.92);
  ctx.fill(path);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, x + 7, y + 12 + i * 15));
  return path;
}

function lineThrough(a: { x: number; y: number }, b: { x: number; y: number }, both: boolean) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const k = 8000 / len;
  return {
    from: both ? { x: a.x - dx * k, y: a.y - dy * k } : a,
    to: { x: a.x + dx * k, y: a.y + dy * k },
  };
}

/** Draws a drawing and returns hit geometry. Context is expected to be in CSS px space. */
export function renderDrawing(
  ctx: CanvasRenderingContext2D,
  d: Drawing,
  m: Mapper,
  selected: boolean,
): Geo | null {
  const pts = d.points.map((p) => ({ x: m.x(p.t), y: m.y(p.p) }));
  if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const path = new Path2D();
  let fillPath: Path2D | undefined;
  const col = d.color;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = d.width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.setLineDash(d.dashed ? [6, 4] : []);
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    path.moveTo(a.x, a.y);
    path.lineTo(b.x, b.y);
  };
  const [a, b, c] = pts;
  let handles = pts.map((p) => ({ x: p.x, y: p.y }));

  switch (d.type) {
    case "trendline":
      seg(a, b);
      break;
    case "ray": {
      const l = lineThrough(a, b, false);
      seg(l.from, l.to);
      break;
    }
    case "extended": {
      const l = lineThrough(a, b, true);
      seg(l.from, l.to);
      break;
    }
    case "arrow": {
      seg(a, b);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const hs = 11;
      path.moveTo(b.x, b.y);
      path.lineTo(b.x - hs * Math.cos(ang - 0.45), b.y - hs * Math.sin(ang - 0.45));
      path.moveTo(b.x, b.y);
      path.lineTo(b.x - hs * Math.cos(ang + 0.45), b.y - hs * Math.sin(ang + 0.45));
      break;
    }
    case "hline": {
      seg({ x: 0, y: a.y }, { x: m.width, y: a.y });
      handles = [{ x: Math.min(Math.max(a.x, 24), m.width - 70), y: a.y }];
      break;
    }
    case "vline": {
      seg({ x: a.x, y: 0 }, { x: a.x, y: m.height });
      handles = [{ x: a.x, y: Math.min(Math.max(a.y, 14), m.height - 14) }];
      break;
    }
    case "channel": {
      seg(a, b);
      const dx = b.x - a.x || 0.0001;
      const yAt = a.y + ((c.x - a.x) / dx) * (b.y - a.y);
      const off = c.y - yAt;
      const a2 = { x: a.x, y: a.y + off };
      const b2 = { x: b.x, y: b.y + off };
      seg(a2, b2);
      const poly = new Path2D();
      poly.moveTo(a.x, a.y);
      poly.lineTo(b.x, b.y);
      poly.lineTo(b2.x, b2.y);
      poly.lineTo(a2.x, a2.y);
      poly.closePath();
      fillPath = poly;
      ctx.fillStyle = rgba(col, 0.08);
      ctx.fill(poly);
      // midline
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + off / 2);
      ctx.lineTo(b.x, b.y + off / 2);
      ctx.stroke();
      ctx.restore();
      handles = [a, b, { x: c.x, y: c.y }];
      break;
    }
    case "rect": {
      const r = new Path2D();
      r.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      path.addPath(r);
      fillPath = r;
      ctx.fillStyle = rgba(col, 0.12);
      ctx.fill(r);
      break;
    }
    case "triangle": {
      const r = new Path2D();
      r.moveTo(a.x, a.y);
      r.lineTo(b.x, b.y);
      r.lineTo(c.x, c.y);
      r.closePath();
      path.addPath(r);
      fillPath = r;
      ctx.fillStyle = rgba(col, 0.12);
      ctx.fill(r);
      break;
    }
    case "ellipse": {
      const r = new Path2D();
      r.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2 + 0.01, Math.abs(b.y - a.y) / 2 + 0.01, 0, 0, Math.PI * 2);
      path.addPath(r);
      fillPath = r;
      ctx.fillStyle = rgba(col, 0.12);
      ctx.fill(r);
      handles = [a, b];
      break;
    }
    case "brush": {
      pts.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
      handles = [];
      break;
    }
    case "fibret": {
      const x1 = Math.min(a.x, b.x);
      const x2 = Math.max(a.x, b.x);
      const p0 = d.points[0].p;
      const p1 = d.points[1].p;
      const levels = FIB_RET.map((lv) => ({ lv, price: p1 + (p0 - p1) * lv }));
      const fp = new Path2D();
      levels.forEach((l, i) => {
        const y = m.y(l.price);
        seg({ x: x1, y }, { x: x2, y });
        const next = levels[i + 1];
        if (next) {
          const y2 = m.y(next.price);
          fp.rect(x1, Math.min(y, y2), x2 - x1, Math.abs(y2 - y));
          if (i % 2 === 0) {
            ctx.fillStyle = rgba(col, 0.07);
            ctx.fillRect(x1, Math.min(y, y2), x2 - x1, Math.abs(y2 - y));
          }
        }
        label(ctx, `${(l.lv * 100).toFixed(1)}%  ${l.price.toFixed(m.digits)}`, x1 + 4, y - 7, col);
      });
      fillPath = fp;
      ctx.setLineDash([2, 4]);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      break;
    }
    case "fibext": {
      const [q0, q1, q2] = d.points;
      const span = q1.p - q0.p;
      const xs = [a.x, b.x, c.x];
      const x1 = Math.min(...xs);
      const x2 = Math.max(...xs) + 40;
      FIB_EXT.forEach((lv) => {
        const price = q2.p + span * lv;
        const y = m.y(price);
        seg({ x: x1, y }, { x: x2, y });
        label(ctx, `${(lv * 100).toFixed(1)}%  ${price.toFixed(m.digits)}`, x2 + 4, y, col);
      });
      ctx.save();
      ctx.setLineDash([2, 4]);
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "fibfan": {
      const dy = b.y - a.y;
      const base = lineThrough(a, b, false);
      seg(base.from, base.to);
      FIB_FAN.forEach((lv) => {
        const tgt = { x: b.x, y: a.y + dy * lv };
        const l = lineThrough(a, tgt, false);
        seg(l.from, l.to);
        label(ctx, `${(lv * 100).toFixed(1)}%`, b.x + 4, tgt.y, col);
      });
      break;
    }
    case "fibtime": {
      const dx = b.x - a.x;
      FIB_TIME.forEach((f) => {
        const x = a.x + dx * f;
        seg({ x, y: 0 }, { x, y: m.height });
        label(ctx, String(f), x + 3, 12, col);
      });
      break;
    }
    case "text": {
      const txt = d.text || "Text";
      ctx.font = "600 14px system-ui, sans-serif";
      const w = ctx.measureText(txt).width;
      ctx.fillStyle = col;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, a.x, a.y);
      const r = new Path2D();
      r.rect(a.x - 3, a.y - 10, w + 6, 20);
      fillPath = r;
      break;
    }
    case "pricelabel": {
      const price = d.points[0].p.toFixed(m.digits);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      fillPath = boxLabel(ctx, [price], a.x + 8, a.y - 12, col);
      seg(a, { x: a.x + 8, y: a.y });
      break;
    }
    case "long":
    case "short": {
      const entry = d.points[0];
      const tp = d.points[1];
      const sl = d.points[2];
      const x1 = a.x;
      const x2 = Math.max(b.x, a.x + 30);
      const yE = a.y;
      const yT = b.y;
      const yS = m.y(sl.p);
      const prof = new Path2D();
      prof.rect(x1, Math.min(yE, yT), x2 - x1, Math.abs(yT - yE));
      const loss = new Path2D();
      loss.rect(x1, Math.min(yE, yS), x2 - x1, Math.abs(yS - yE));
      ctx.fillStyle = "rgba(38,166,154,0.22)";
      ctx.fill(prof);
      ctx.fillStyle = "rgba(239,83,80,0.22)";
      ctx.fill(loss);
      const fp = new Path2D();
      fp.addPath(prof);
      fp.addPath(loss);
      fillPath = fp;
      seg({ x: x1, y: yE }, { x: x2, y: yE });
      ctx.strokeStyle = "#9e9e9e";
      ctx.stroke(path);
      const rr = Math.abs(entry.p - sl.p) === 0 ? 0 : Math.abs(tp.p - entry.p) / Math.abs(entry.p - sl.p);
      const pct = (v: number) => (((v - entry.p) / entry.p) * 100).toFixed(2);
      label(ctx, `Target ${tp.p.toFixed(m.digits)} (${pct(tp.p)}%)`, x1 + 6, yT + (yT < yE ? 10 : -10), "#26a69a");
      label(ctx, `Stop ${sl.p.toFixed(m.digits)} (${pct(sl.p)}%)`, x1 + 6, yS + (yS < yE ? 10 : -10), "#ef5350");
      label(ctx, `${d.type === "long" ? "LONG" : "SHORT"}  R:R ${rr.toFixed(2)}  @ ${entry.p.toFixed(m.digits)}`, x1 + 6, yE - 9, "#e0e0e0");
      ctx.restore();
      ctx.save();
      handles = [{ x: x1, y: yE }, { x: x2, y: yT }, { x: x2, y: yS }];
      break;
    }
    case "measure": {
      const dp = d.points[1].p - d.points[0].p;
      const up = dp >= 0;
      const mc = up ? "#26a69a" : "#ef5350";
      const r = new Path2D();
      r.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      fillPath = r;
      ctx.fillStyle = rgba(mc, 0.14);
      ctx.fill(r);
      ctx.strokeStyle = mc;
      seg(a, b);
      const bars = Math.round(m.logical(d.points[1].t) - m.logical(d.points[0].t));
      const pct = (dp / d.points[0].p) * 100;
      const lines = [
        `${dp >= 0 ? "+" : ""}${dp.toFixed(m.digits)} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`,
        `${bars} bars · ${fmtDuration(d.points[1].t - d.points[0].t)}`,
      ];
      const bx = Math.max(a.x, b.x) + 8;
      const by = (a.y + b.y) / 2 - 20;
      const lb = boxLabel(ctx, lines, bx, by, mc);
      fillPath.addPath(lb);
      break;
    }
  }

  if (d.type !== "long" && d.type !== "short") {
    ctx.stroke(path);
  }
  ctx.restore();

  if (d.type === "hline") {
    ctx.save();
    const price = d.points[0].p.toFixed(m.digits);
    ctx.font = "11px ui-monospace, monospace";
    const w = ctx.measureText(price).width + 10;
    ctx.fillStyle = col;
    ctx.fillRect(m.width - w, a.y - 9, w, 18);
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(price, m.width - w / 2, a.y);
    ctx.restore();
  }

  if (selected) {
    ctx.save();
    ctx.fillStyle = "#0b0e13";
    ctx.strokeStyle = d.locked ? "#9e9e9e" : "#4aa3ff";
    ctx.lineWidth = 2;
    for (const h of handles) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  return { path, fillPath, handles };
}
