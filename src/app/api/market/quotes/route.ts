import { NextResponse } from "next/server";
import { INSTRUMENTS } from "@/lib/instruments";

export const dynamic = "force-dynamic";

export async function GET() {
  const crypto = INSTRUMENTS.filter((item) => item.binance);
  const symbols = crypto.map((item) => item.binance);
  try {
    const query = encodeURIComponent(JSON.stringify(symbols));
    const [bookResponse, statsResponse] = await Promise.all([
      fetch(`https://api.binance.com/api/v3/ticker/bookTicker?symbols=${query}`, { cache: "no-store" }),
      fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${query}`, { cache: "no-store" }),
    ]);
    if (!bookResponse.ok || !statsResponse.ok) {
      return NextResponse.json({ error: "Public crypto market feed unavailable" }, { status: 502 });
    }
    const books = (await bookResponse.json()) as Array<{ symbol: string; bidPrice: string; askPrice: string }>;
    const stats = (await statsResponse.json()) as Array<{
      symbol: string; highPrice: string; lowPrice: string; openPrice: string; priceChangePercent: string;
    }>;
    const statMap = new Map(stats.map((item) => [item.symbol, item]));
    const quotes = crypto.flatMap((instrument) => {
      const book = books.find((item) => item.symbol === instrument.binance);
      const stat = instrument.binance ? statMap.get(instrument.binance) : undefined;
      if (!book || !stat) return [];
      const bid = Number(book.bidPrice);
      const ask = Number(book.askPrice);
      const high = Number(stat.highPrice);
      const low = Number(stat.lowPrice);
      const open = Number(stat.openPrice);
      const changePct = Number(stat.priceChangePercent);
      if (![bid, ask, high, low, open, changePct].every(Number.isFinite)) return [];
      return [{ symbol: instrument.symbol, bid, ask, high, low, open, changePct }];
    });
    return NextResponse.json({ quotes, source: "Binance public market data", updatedAt: Date.now() }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to reach public crypto market feed" }, { status: 502 });
  }
}
