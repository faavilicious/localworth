// "Look up any token" in the Market section. Pure helpers, no network.
import type { MarketDays, MarketSeries } from "./market";
import type { Risk } from "./risk";

// Which on-chain candles to ask for, so each range gets a useful number of points.
export type OhlcvPlan = { timeframe: "minute" | "hour" | "day"; aggregate: number; limit: number };

export function ohlcvPlan(days: MarketDays): OhlcvPlan {
  if (days === 1) return { timeframe: "minute", aggregate: 15, limit: 96 }; // every 15 minutes
  if (days === 7) return { timeframe: "hour", aggregate: 1, limit: 168 }; // every hour
  return { timeframe: "hour", aggregate: 4, limit: 180 }; // every 4 hours
}

// CoinGecko on-chain OHLCV rows are [unix seconds, open, high, low, close, volume], newest first.
// Returns [unix ms, close] pairs, oldest first, for the chart.
export function closesFromOhlcv(list: unknown): [number, number][] {
  if (!Array.isArray(list)) return [];
  return list
    .map((c: any) => [Number(c?.[0]) * 1000, Number(c?.[4])] as [number, number])
    .filter(([t, v]) => isFinite(t) && t > 0 && isFinite(v) && v > 0)
    .sort((a, b) => a[0] - b[0]);
}

export type TokenView = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  listed: boolean; // has its own CoinGecko coin page
  longTail: boolean;
  price: number | null; // in the chosen currency
  change24hPct: number | null;
  liquidity: number | null; // money in its trading pools, chosen currency
  volume24h: number | null; // chosen currency
  marketCap: number | null; // chosen currency
  risk: Risk | null; // money values already in the chosen currency
  series: MarketSeries;
  source: "coin" | "pools"; // chart from the CoinGecko coin page, or from on-chain trades
};

// Dollar amounts to the chosen currency, keeping missing values missing.
export function toLocal(usd: number | null | undefined, perUsd: number): number | null {
  return usd === null || usd === undefined || !isFinite(usd) ? null : usd * perUsd;
}

export function riskToLocal(risk: Risk | null, perUsd: number): Risk | null {
  if (!risk) return null;
  return { ...risk, reasons: risk.reasons.map((r) => (r.money && r.value != null ? { ...r, value: r.value * perUsd } : r)) };
}
