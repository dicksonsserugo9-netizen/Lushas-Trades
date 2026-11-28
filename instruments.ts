export type Category = "Forex" | "Crypto" | "Metals" | "Indices" | "Energy";

export interface Instrument {
  symbol: string;
  category: Category;
  description: string;
  base: string;
  quote: string;
  digits: number;
  /** price value of one "pip" (or one point for non-FX) */
  pipSize: number;
  contractSize: number;
  /** DEMO anchor price used ONLY for simulated demo quotes */
  demoBase: number;
  /** DEMO daily volatility in percent */
  demoVol: number;
  /** spread in points (demo assumption) */
  spreadPts: number;
  /** public market-data symbol on Binance when a real feed exists */
  binance?: string;
}

const fx = (
  symbol: string,
  description: string,
  demoBase: number,
  jpy = false,
  spreadPts = 12,
): Instrument => ({
  symbol,
  category: "Forex",
  description,
  base: symbol.slice(0, 3),
  quote: symbol.slice(3),
  digits: jpy ? 3 : 5,
  pipSize: jpy ? 0.01 : 0.0001,
  contractSize: 100000,
  demoBase,
  demoVol: 0.45,
  spreadPts,
});

export const INSTRUMENTS: Instrument[] = [
  fx("EURUSD", "Euro vs US Dollar", 1.085),
  fx("GBPUSD", "Great Britain Pound vs US Dollar", 1.268, false, 15),
  fx("USDJPY", "US Dollar vs Japanese Yen", 151.2, true, 14),
  fx("USDCHF", "US Dollar vs Swiss Franc", 0.902, false, 16),
  fx("USDCAD", "US Dollar vs Canadian Dollar", 1.362, false, 16),
  fx("AUDUSD", "Australian Dollar vs US Dollar", 0.655, false, 13),
  fx("NZDUSD", "New Zealand Dollar vs US Dollar", 0.602, false, 16),
  fx("EURGBP", "Euro vs Great Britain Pound", 0.856, false, 16),
  fx("EURJPY", "Euro vs Japanese Yen", 164.1, true, 18),
  fx("GBPJPY", "Great Britain Pound vs Japanese Yen", 191.8, true, 24),
  {
    symbol: "BTCUSD",
    category: "Crypto",
    description: "Bitcoin vs US Dollar",
    base: "BTC",
    quote: "USD",
    digits: 2,
    pipSize: 1,
    contractSize: 1,
    demoBase: 60000,
    demoVol: 2.2,
    spreadPts: 1000,
    binance: "BTCUSDT",
  },
  {
    symbol: "ETHUSD",
    category: "Crypto",
    description: "Ethereum vs US Dollar",
    base: "ETH",
    quote: "USD",
    digits: 2,
    pipSize: 0.1,
    contractSize: 1,
    demoBase: 3000,
    demoVol: 2.8,
    spreadPts: 80,
    binance: "ETHUSDT",
  },
  {
    symbol: "SOLUSD",
    category: "Crypto",
    description: "Solana vs US Dollar",
    base: "SOL",
    quote: "USD",
    digits: 2,
    pipSize: 0.01,
    contractSize: 1,
    demoBase: 150,
    demoVol: 3.5,
    spreadPts: 20,
    binance: "SOLUSDT",
  },
  {
    symbol: "XRPUSD",
    category: "Crypto",
    description: "Ripple vs US Dollar",
    base: "XRP",
    quote: "USD",
    digits: 4,
    pipSize: 0.0001,
    contractSize: 1,
    demoBase: 0.55,
    demoVol: 3.2,
    spreadPts: 20,
    binance: "XRPUSDT",
  },
  {
    symbol: "XAUUSD",
    category: "Metals",
    description: "Gold vs US Dollar",
    base: "XAU",
    quote: "USD",
    digits: 2,
    pipSize: 0.1,
    contractSize: 100,
    demoBase: 2350,
    demoVol: 0.9,
    spreadPts: 25,
  },
  {
    symbol: "XAGUSD",
    category: "Metals",
    description: "Silver vs US Dollar",
    base: "XAG",
    quote: "USD",
    digits: 3,
    pipSize: 0.01,
    contractSize: 5000,
    demoBase: 28,
    demoVol: 1.6,
    spreadPts: 30,
  },
  {
    symbol: "US30",
    category: "Indices",
    description: "Dow Jones Industrial Average",
    base: "US30",
    quote: "USD",
    digits: 1,
    pipSize: 1,
    contractSize: 1,
    demoBase: 39000,
    demoVol: 0.8,
    spreadPts: 20,
  },
  {
    symbol: "NAS100",
    category: "Indices",
    description: "Nasdaq 100",
    base: "NAS100",
    quote: "USD",
    digits: 1,
    pipSize: 1,
    contractSize: 1,
    demoBase: 18000,
    demoVol: 1.1,
    spreadPts: 18,
  },
  {
    symbol: "SPX500",
    category: "Indices",
    description: "S&P 500",
    base: "SPX500",
    quote: "USD",
    digits: 1,
    pipSize: 1,
    contractSize: 1,
    demoBase: 5200,
    demoVol: 0.9,
    spreadPts: 6,
  },
  {
    symbol: "GER40",
    category: "Indices",
    description: "DAX 40",
    base: "GER40",
    quote: "EUR",
    digits: 1,
    pipSize: 1,
    contractSize: 1,
    demoBase: 18200,
    demoVol: 0.9,
    spreadPts: 12,
  },
  {
    symbol: "USOIL",
    category: "Energy",
    description: "WTI Crude Oil",
    base: "WTI",
    quote: "USD",
    digits: 3,
    pipSize: 0.01,
    contractSize: 1000,
    demoBase: 80,
    demoVol: 1.8,
    spreadPts: 30,
  },
  {
    symbol: "UKOIL",
    category: "Energy",
    description: "Brent Crude Oil",
    base: "BRENT",
    quote: "USD",
    digits: 3,
    pipSize: 0.01,
    contractSize: 1000,
    demoBase: 84,
    demoVol: 1.7,
    spreadPts: 32,
  },
];

export const CATEGORIES: Category[] = ["Forex", "Crypto", "Metals", "Indices", "Energy"];

export const INSTRUMENT_MAP: Record<string, Instrument> = Object.fromEntries(
  INSTRUMENTS.map((i) => [i.symbol, i]),
);

export function getInstrument(symbol: string): Instrument {
  return INSTRUMENT_MAP[symbol] ?? INSTRUMENTS[0];
}

export const DEFAULT_WATCHLIST = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "USDCAD",
  "AUDUSD",
  "NZDUSD",
  "BTCUSD",
  "ETHUSD",
  "XAUUSD",
  "XAGUSD",
  "US30",
  "NAS100",
  "SPX500",
  "GER40",
  "USOIL",
  "UKOIL",
];

export function fmtPrice(v: number | undefined | null, digits: number): string {
  if (v === undefined || v === null || !Number.isFinite(v)) return "—";
  return v.toFixed(digits);
}
