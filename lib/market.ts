// The "Market" section: SOL, BTC, ETH and the two dollar coins (USDC, USDT) over 1, 7 or 30 days.

export const MARKET_COINS = [
  { key: "sol", id: "solana", symbol: "SOL", name: "Solana" },
  { key: "btc", id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { key: "eth", id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { key: "usdc", id: "usd-coin", symbol: "USDC", name: "USD Coin" },
  { key: "usdt", id: "tether", symbol: "USDT", name: "Tether" },
] as const;

export type MarketKey = (typeof MARKET_COINS)[number]["key"];
export const MARKET_DAYS = [1, 7, 30] as const;
export type MarketDays = (typeof MARKET_DAYS)[number];

export type MarketPoint = { t: number; v: number }; // t in milliseconds
export type MarketSeries = {
  symbol: string;
  name: string;
  points: MarketPoint[];
  price: number | null;
  changePct: number | null;
  high: number | null;
  low: number | null;
  approx: boolean; // true when the currency's own history wasn't available, so US dollar history was converted at today's rate
};

export function parseDays(x: string | null): MarketDays {
  const n = Number(x);
  return (MARKET_DAYS as readonly number[]).includes(n) ? (n as MarketDays) : 7;
}

// Keep the chart light: at most `max` points, always keeping the first and the last.
export function downsample<T>(xs: T[], max: number): T[] {
  if (xs.length <= max || max < 2) return xs;
  const out: T[] = [];
  const step = (xs.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(xs[Math.round(i * step)]);
  return out;
}

export function toSeries(
  coin: { symbol: string; name: string },
  raw: [number, number][],
  factor: number,
  approx: boolean,
  max = 160,
): MarketSeries {
  const clean = raw
    .filter((p) => Array.isArray(p) && isFinite(Number(p[0])) && isFinite(Number(p[1])) && Number(p[1]) > 0)
    .map(([t, v]) => ({ t: Number(t), v: Number(v) * factor }))
    .sort((a, b) => a.t - b.t);
  const points = downsample(clean, max);
  if (!clean.length) return { ...coin, points, price: null, changePct: null, high: null, low: null, approx };
  const vals = clean.map((p) => p.v);
  const first = clean[0].v;
  const last = clean[clean.length - 1].v;
  return {
    ...coin,
    points,
    price: last,
    changePct: first ? ((last - first) / first) * 100 : null,
    high: Math.max(...vals),
    low: Math.min(...vals),
    approx,
  };
}
