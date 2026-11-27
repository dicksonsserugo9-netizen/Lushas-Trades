"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DEFAULT_SMC, SmcToggles } from "@/lib/smc";
import { IndicatorInstance } from "@/lib/indicators";
import { DEFAULT_WATCHLIST, INSTRUMENTS, getInstrument } from "@/lib/instruments";
import { initialDemoQuote, Quote, stepDemoQuote } from "@/lib/demoData";
import { Timeframe } from "@/lib/timeframes";

/* ------------------------------ workspace ------------------------------ */

export type ChartType = "candles" | "bars" | "line" | "area" | "heikin";
export type LayoutMode = "single" | "cols" | "rows" | "grid";

export interface Appearance {
  up: string;
  down: string;
  bg: string; // "" = theme default
  grid: boolean;
  showVolume: boolean;
  priceLine: boolean;
  timezone: string;
}

export interface ChartState {
  id: string;
  symbol: string;
  tf: Timeframe;
  type: ChartType;
  indicators: IndicatorInstance[];
  smc: SmcToggles;
}

export interface Workspace {
  theme: "dark" | "light";
  appearance: Appearance;
  charts: ChartState[];
  layout: LayoutMode;
  activeChart: string;
  watchlist: string[];
  panels: { left: number; right: number; bottom: number };
  risk: { maxRiskPct: number; maxLots: number };
}

export const DEFAULT_APPEARANCE: Appearance = {
  up: "#26a69a",
  down: "#ef5350",
  bg: "",
  grid: true,
  showVolume: true,
  priceLine: true,
  timezone: "UTC",
};

export function newChart(symbol = "BTCUSD", tf: Timeframe = "H1"): ChartState {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    symbol,
    tf,
    type: "candles",
    indicators: [],
    smc: { ...DEFAULT_SMC },
  };
}

function defaultWorkspace(): Workspace {
  const c = newChart();
  return {
    theme: "dark",
    appearance: DEFAULT_APPEARANCE,
    charts: [c],
    layout: "single",
    activeChart: c.id,
    watchlist: DEFAULT_WATCHLIST,
    panels: { left: 330, right: 300, bottom: 230 },
    risk: { maxRiskPct: 2, maxLots: 10 },
  };
}

const WS_KEY = "lushas.workspace.v1";

interface WsCtx {
  ws: Workspace;
  hydrated: boolean;
  update: (fn: (w: Workspace) => Workspace) => void;
  updateChart: (id: string, patch: Partial<ChartState>) => void;
  activeChart: ChartState;
}

const WorkspaceContext = createContext<WsCtx | null>(null);
export const useWorkspace = () => {
  const v = useContext(WorkspaceContext);
  if (!v) throw new Error("WorkspaceProvider missing");
  return v;
};

/* -------------------------------- quotes -------------------------------- */

interface FeedStatus {
  liveOk: boolean;
  lastLive: number | null;
  error: string | null;
}

interface QuotesCtx {
  quotes: Record<string, Quote>;
  feed: FeedStatus;
  online: boolean;
}
const QuotesContext = createContext<QuotesCtx | null>(null);
export const useQuotes = () => {
  const v = useContext(QuotesContext);
  if (!v) throw new Error("QuotesProvider missing");
  return v;
};

/* ------------------------- alerts / journal / toast ------------------------- */

export interface PriceAlert {
  id: string;
  symbol: string;
  condition: "above" | "below";
  price: number;
  active: boolean;
  note: string;
  created: number;
  triggered?: number;
}

export interface JournalEntry {
  id: string;
  ts: number;
  level: "info" | "warn" | "error" | "success";
  message: string;
}

export interface Toast {
  id: string;
  level: JournalEntry["level"];
  message: string;
  action?: { label: string; run: () => void };
  sticky?: boolean;
}

interface AppCtx {
  alerts: PriceAlert[];
  addAlert: (a: Omit<PriceAlert, "id" | "created" | "active">) => void;
  removeAlert: (id: string) => void;
  toggleAlert: (id: string) => void;
  journal: JournalEntry[];
  log: (message: string, level?: JournalEntry["level"]) => void;
  clearJournal: () => void;
  toast: (message: string, level?: Toast["level"], action?: Toast["action"], sticky?: boolean) => void;
  // PWA
  canInstall: boolean;
  installed: boolean;
  install: () => Promise<void>;
  swState: "unsupported" | "registering" | "active" | "error";
  notifPermission: NotificationPermission | "unsupported";
  requestNotifications: () => Promise<void>;
}
const AppContext = createContext<AppCtx | null>(null);
export const useApp = () => {
  const v = useContext(AppContext);
  if (!v) throw new Error("AppProvider missing");
  return v;
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  /* ---- workspace ---- */
  const [ws, setWs] = useState<Workspace>(defaultWorkspace);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = loadJson<Partial<Workspace> | null>(WS_KEY, null);
    if (saved) {
      const base = defaultWorkspace();
      const merged: Workspace = {
        ...base,
        ...saved,
        appearance: { ...base.appearance, ...(saved.appearance ?? {}) },
        panels: { ...base.panels, ...(saved.panels ?? {}) },
        risk: { ...base.risk, ...(saved.risk ?? {}) },
      };
      if (!merged.charts?.length) merged.charts = base.charts;
      merged.charts = merged.charts.map((c) => ({ ...c, smc: { ...DEFAULT_SMC, ...(c.smc ?? {}) } }));
      if (!merged.charts.some((c) => c.id === merged.activeChart)) merged.activeChart = merged.charts[0].id;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWs(merged);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(WS_KEY, JSON.stringify(ws));
      } catch {
        /* storage full or unavailable */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [ws, hydrated]);

  useEffect(() => {
    document.documentElement.dataset.theme = ws.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ws.theme === "dark" ? "#0b0e13" : "#f3f5f8");
  }, [ws.theme]);

  const update = useCallback((fn: (w: Workspace) => Workspace) => setWs((w) => fn(w)), []);
  const updateChart = useCallback(
    (id: string, patch: Partial<ChartState>) =>
      setWs((w) => ({ ...w, charts: w.charts.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
    [],
  );
  const activeChart = ws.charts.find((c) => c.id === ws.activeChart) ?? ws.charts[0];

  /* ---- toasts / journal ---- */
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const toast = useCallback<AppCtx["toast"]>((message, level = "info", action, sticky) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, level, message, action, sticky }]);
    if (!sticky) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);
  const log = useCallback<AppCtx["log"]>((message, level = "info") => {
    setJournal((j) => [{ id: Math.random().toString(36).slice(2), ts: Date.now(), level, message }, ...j].slice(0, 300));
  }, []);

  /* ---- quotes ---- */
  const [quotes, setQuotes] = useState<Record<string, Quote>>(() =>
    Object.fromEntries(INSTRUMENTS.map((i) => [i.symbol, initialDemoQuote(i.symbol)])),
  );
  const [feed, setFeed] = useState<FeedStatus>({ liveOk: false, lastLive: null, error: null });
  const [online, setOnline] = useState(true);
  const liveRef = useRef<Record<string, Quote>>({});
  const liveOkRef = useRef(false);

  useEffect(() => {
    // DEMO simulator: ticks every second for symbols without a genuine feed.
    const id = setInterval(() => {
      setQuotes((prev) => {
        const next = { ...prev };
        for (const inst of INSTRUMENTS) {
          const live = liveOkRef.current && inst.binance && liveRef.current[inst.symbol];
          if (live) next[inst.symbol] = liveRef.current[inst.symbol];
          else {
            const base = prev[inst.symbol].source === "LIVE" ? initialDemoQuote(inst.symbol) : prev[inst.symbol];
            next[inst.symbol] = stepDemoQuote(base);
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      try {
        const r = await fetch("/api/market/quotes", { cache: "no-store" });
        if (!r.ok) throw new Error(`Feed HTTP ${r.status}`);
        const j = (await r.json()) as {
          quotes: { symbol: string; bid: number; ask: number; high: number; low: number; open: number; changePct: number }[];
        };
        if (stop) return;
        const map: Record<string, Quote> = {};
        for (const q of j.quotes) {
          if (!q.symbol || !Number.isFinite(q.bid) || !Number.isFinite(q.ask)) continue;
          map[q.symbol] = { ...q, ts: Date.now(), source: "LIVE", status: "LIVE" };
        }
        liveRef.current = map;
        liveOkRef.current = Object.keys(map).length > 0;
        setFeed({ liveOk: liveOkRef.current, lastLive: Date.now(), error: null });
      } catch (e) {
        liveOkRef.current = false;
        setFeed((f) => ({ ...f, liveOk: false, error: e instanceof Error ? e.message : "Live feed unavailable" }));
      }
    };
    poll();
    const id = setInterval(poll, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);

  /* ---- alerts ---- */
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const alertsLoaded = useRef(false);
  const lastPrice = useRef<Record<string, number>>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAlerts(loadJson<PriceAlert[]>("lushas.alerts.v1", []));
    alertsLoaded.current = true;
  }, []);
  useEffect(() => {
    if (alertsLoaded.current) localStorage.setItem("lushas.alerts.v1", JSON.stringify(alerts));
  }, [alerts]);

  const notifyBrowser = useCallback((title: string, body: string) => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    navigator.serviceWorker?.getRegistration().then((reg) => {
      if (reg) reg.showNotification(title, { body, icon: "/icons/icon-192.png", tag: "lushas-alert" });
      else new Notification(title, { body });
    });
  }, []);

  useEffect(() => {
    const fired: PriceAlert[] = [];
    for (const a of alerts) {
      const q = quotes[a.symbol];
      if (!q || !a.active) continue;
      const price = (q.bid + q.ask) / 2;
      const prev = lastPrice.current[a.symbol];
      if (prev !== undefined) {
        const hit = a.condition === "above" ? prev < a.price && price >= a.price : prev > a.price && price <= a.price;
        if (hit) fired.push(a);
      }
    }
    for (const q of Object.values(quotes)) lastPrice.current[q.symbol] = (q.bid + q.ask) / 2;
    if (fired.length) {
      setAlerts((list) => list.map((a) => (fired.some((f) => f.id === a.id) ? { ...a, active: false, triggered: Date.now() } : a)));
      for (const a of fired) {
        const src = quotes[a.symbol]?.source === "LIVE" ? "" : " (DEMO price)";
        const msg = `Price alert: ${a.symbol} crossed ${a.condition} ${a.price}${src}`;
        toast(msg, "warn", undefined, true);
        log(msg, "warn");
        notifyBrowser("LUSHAS TRADES alert", msg);
      }
    }
  }, [quotes, alerts, toast, log, notifyBrowser]);

  const addAlert = useCallback<AppCtx["addAlert"]>(
    (a) =>
      setAlerts((l) => [
        { ...a, id: Math.random().toString(36).slice(2), created: Date.now(), active: true },
        ...l,
      ]),
    [],
  );
  const removeAlert = useCallback((id: string) => setAlerts((l) => l.filter((a) => a.id !== id)), []);
  const toggleAlert = useCallback(
    (id: string) => setAlerts((l) => l.map((a) => (a.id === id ? { ...a, active: !a.active, triggered: undefined } : a))),
    [],
  );

  /* ---- PWA ---- */
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [swState, setSwState] = useState<AppCtx["swState"]>("registering");
  const [notifPermission, setNotifPermission] = useState<AppCtx["notifPermission"]>("unsupported");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    if (typeof Notification !== "undefined") setNotifPermission(Notification.permission);
    const before = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    const done = () => {
      setInstalled(true);
      setInstallEvt(null);
    };
    window.addEventListener("beforeinstallprompt", before);
    window.addEventListener("appinstalled", done);

    if (!("serviceWorker" in navigator)) {
      setSwState("unsupported");
    } else if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          setSwState("active");
          const prompt = (w: ServiceWorker) =>
            toast("A new version of LUSHAS TRADES is available.", "info", {
              label: "Update now",
              run: () => w.postMessage({ type: "SKIP_WAITING" }),
            }, true);
          if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const w = reg.installing;
            w?.addEventListener("statechange", () => {
              if (w.state === "installed" && navigator.serviceWorker.controller) prompt(w);
            });
          });
          setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
        })
        .catch(() => setSwState("error"));
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        window.location.reload();
      });
    } else {
      setSwState("unsupported");
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", before);
      window.removeEventListener("appinstalled", done);
    };
  }, [toast]);

  const install = useCallback(async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    await installEvt.userChoice;
    setInstallEvt(null);
  }, [installEvt]);

  const requestNotifications = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setNotifPermission(p);
  }, []);

  const wsValue = useMemo<WsCtx>(
    () => ({ ws, hydrated, update, updateChart, activeChart }),
    [ws, hydrated, update, updateChart, activeChart],
  );
  const qValue = useMemo(() => ({ quotes, feed, online }), [quotes, feed, online]);
  const appValue = useMemo<AppCtx>(
    () => ({
      alerts,
      addAlert,
      removeAlert,
      toggleAlert,
      journal,
      log,
      clearJournal: () => setJournal([]),
      toast,
      canInstall: !!installEvt,
      installed,
      install,
      swState,
      notifPermission,
      requestNotifications,
    }),
    [alerts, addAlert, removeAlert, toggleAlert, journal, log, toast, installEvt, installed, install, swState, notifPermission, requestNotifications],
  );

  useEffect(() => {
    log("LUSHAS TRADES terminal started. No broker connected — DEMO MODE.", "info");
  }, [log]);

  return (
    <WorkspaceContext.Provider value={wsValue}>
      <QuotesContext.Provider value={qValue}>
        <AppContext.Provider value={appValue}>
          {children}
          <div className="pointer-events-none fixed bottom-16 right-3 z-[100] flex w-[min(92vw,360px)] flex-col gap-2 md:bottom-4">
            {toasts.map((t) => (
              <div
                key={t.id}
                role="status"
                className={`pointer-events-auto rounded-md border px-3 py-2 text-sm shadow-xl backdrop-blur ${
                  t.level === "error"
                    ? "border-down/50 bg-panel text-down"
                    : t.level === "warn"
                      ? "border-amber-400/50 bg-panel text-amber-400"
                      : t.level === "success"
                        ? "border-up/50 bg-panel text-up"
                        : "border-accent/50 bg-panel text-fg"
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="flex-1">{t.message}</span>
                  <button aria-label="Dismiss" className="text-muted hover:text-fg" onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))}>
                    ✕
                  </button>
                </div>
                {t.action && (
                  <button className="mt-2 rounded bg-accent px-2 py-1 text-xs font-semibold text-white" onClick={t.action.run}>
                    {t.action.label}
                  </button>
                )}
              </div>
            ))}
          </div>
        </AppContext.Provider>
      </QuotesContext.Provider>
    </WorkspaceContext.Provider>
  );
}

export function useInstrument(symbol: string) {
  return getInstrument(symbol);
}
