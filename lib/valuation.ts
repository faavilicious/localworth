import type { Fiat, Holding, HistoryPoint, Portfolio, Row, TokenInfo, TokenPrice } from "./types";

export const WSOL_MINT = "So11111111111111111111111111111111111111112";

// A token counts as "long tail" when CoinGecko only knows it from on-chain trading
// (no main CoinGecko listing) or its market value is under $10 million.
export const LONG_TAIL_MCAP_USD = 10_000_000;

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export function isSolanaAddress(s: string): boolean {
  return BASE58.test(s);
}

// /exchange_rates gives every currency's rate against 1 BTC. Turn that into "units per 1 US dollar".
export function fiatFromExchangeRates(json: any): Fiat[] {
  const rates = json?.rates ?? {};
  const usd = rates.usd?.value;
  if (!usd) return [];
  return Object.entries<any>(rates)
    .filter(([, r]) => r?.type === "fiat" && typeof r.value === "number" && r.value > 0)
    .map(([code, r]) => ({ code, name: r.name, unit: r.unit, perUsd: r.value / usd }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function buildPortfolio(args: {
  address: string;
  holdings: Holding[];
  prices: Map<string, TokenPrice>;
  info: Map<string, TokenInfo>;
  fiat: Fiat;
  sample?: boolean;
}): Portfolio {
  const { address, holdings, prices, info, fiat } = args;
  const rows: Row[] = holdings.map((h) => {
    const p = prices.get(h.mint);
    const i = info.get(h.mint);
    const priceUsd = p?.usd ?? null;
    const price = priceUsd === null ? null : priceUsd * fiat.perUsd;
    const value = price === null ? null : price * h.amount;
    const pct = p?.change24hPct ?? null;
    // Value 24h ago = value / (1 + pct/100), so today's gain or loss is the difference.
    const change24h = value !== null && pct !== null && pct > -100 ? value - value / (1 + pct / 100) : null;
    const mcap = p?.marketCapUsd ?? null;
    const isSol = h.mint === WSOL_MINT;
    return {
      mint: h.mint,
      name: isSol ? "Solana" : i?.name || "Unknown token",
      symbol: isSol ? "SOL" : i?.symbol || h.mint.slice(0, 4) + "…" + h.mint.slice(-4),
      image: i?.image ?? null,
      amount: h.amount,
      price,
      value,
      change24hPct: pct,
      change24h,
      longTail: !isSol && priceUsd !== null && (!i?.coingeckoId || (mcap !== null && mcap < LONG_TAIL_MCAP_USD)),
    };
  });

  const priced = rows.filter((r) => r.value !== null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const unpriced = rows.filter((r) => r.value === null);
  const total = priced.reduce((s, r) => s + (r.value ?? 0), 0);
  const change24h = priced.reduce((s, r) => s + (r.change24h ?? 0), 0);
  const before = total - change24h;
  return {
    address,
    currency: { code: fiat.code, name: fiat.name, unit: fiat.unit },
    total,
    change24h,
    change24hPct: before > 0 ? (change24h / before) * 100 : null,
    rows: priced,
    unpriced,
    fetchedAt: new Date().toISOString(),
    sample: !!args.sample,
  };
}

// Daily wallet value: today's balances times each day's closing price.
// series: per token, a list of [unixSeconds, closeUsd]. A token with no candle on a day
// carries its last known close forward; before its first candle it counts as 0.
export function buildHistory(
  tokens: { amount: number; series: [number, number][] }[],
  perUsd: number,
): HistoryPoint[] {
  const DAY = 86400;
  const days = new Set<number>();
  for (const t of tokens) for (const [ts] of t.series) days.add(Math.floor(ts / DAY) * DAY);
  const sortedDays = [...days].sort((a, b) => a - b);
  const lookups = tokens.map((t) => {
    const m = new Map<number, number>();
    for (const [ts, close] of t.series) m.set(Math.floor(ts / DAY) * DAY, close);
    return { amount: t.amount, m, last: 0 };
  });
  return sortedDays.map((d) => {
    let v = 0;
    for (const l of lookups) {
      const c = l.m.get(d);
      if (c !== undefined) l.last = c;
      v += l.amount * l.last * perUsd;
    }
    return { t: d, value: v };
  });
}
