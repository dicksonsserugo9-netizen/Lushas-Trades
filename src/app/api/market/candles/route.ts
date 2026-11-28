import { NextRequest, NextResponse } from "next/server";
import { getInstrument } from "@/lib/instruments";
import { aggregateCandles, Candle, TF_SECONDS, Timeframe } from "@/lib/timeframes";

export const dynamic = "force-dynamic";

const NATIVE_INTERVAL: Partial<Record<Timeframe, string>> = {
  M1: "1m", M3: "3m", M5: "5m", M15: "15m", M30: "30m",
  H1: "1h", H2: "2h", H4: "4h", H6: "6h", H8: "8h", H12: "12h",
  D1: "1d", W1: "1w", MN1: "1M",
};

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get("symbol") ?? "";
  const tfValue = request.nextUrl.searchParams.get("tf") ?? "M5";
  const instrument = getInstrument(symbol);
  if (!instrument.binance || !Object.prototype.hasOwnProperty.call(TF_SECONDS, tfValue)) {
    return NextResponse.json({ error: "Unsupported live market symbol or timeframe" }, { status: 400 });
  }

  const tf = tfValue as Timeframe;
  const interval = NATIVE_INTERVAL[tf] ?? (tf.startsWith("H") ? "1h" : "1m");
  const baseSeconds = interval.endsWith("h") ? Number.parseInt(interval) * 3600
    : interval.endsWith("m") ? Number.parseInt(interval) * 60
    : interval === "1d" ? 86400 : interval === "1w" ? 604800 : 2592000;

  try {
    const url = new URL("https://api.binance.com/api/v3/klines");
    url.searchParams.set("symbol", instrument.binance);
    url.searchParams.set("interval", interval);
    url.searchParams.set("limit", "1000");
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      return NextResponse.json({ error: "Public crypto candle feed unavailable" }, { status: 502 });
    }
    const rows = (await response.json()) as Array<Array<string | number>>;
    const candles: Candle[] = rows.map((row) => ({
      time: Math.floor(Number(row[0]) / 1000),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    })).filter((c) => [c.time, c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite));
    const result = baseSeconds === TF_SECONDS[tf] ? candles : aggregateCandles(candles, TF_SECONDS[tf]);
    return NextResponse.json({ candles: result, source: "Binance public market data" }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to reach public crypto candle feed" }, { status: 502 });
  }
}
