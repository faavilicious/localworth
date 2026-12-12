import type { Fiat, Holding, HistoryPoint, Portfolio, Row, TokenInfo, TokenPrice } from "./types";
import { assessRisk, type Risk, type TokenSecurity } from "./risk.ts";

export const WSOL_MINT = "So11111111111111111111111111111111111111112";

// A token counts as "long tail" when CoinGecko only knows it from on-chain trading
// (no main CoinGecko listing) or its market value is under $10 million.
export const LONG_TAIL_MCAP_USD = 10_000_000;

// A holding is "hard to sell" when its token barely trades: almost no money in its
// trading pools, the holding is bigger than half of that money, or nobody has traded it
// for 30 days. Its quoted price can't really be cashed out, so it stays out of the total.
export const MIN_RESERVE_USD = 1_000;
export const MAX_SHARE_OF_RESERVE = 0.5;
export const STALE_TRADE_SECONDS = 30 * 86400;
export const DUST_USD = 0.01;
const STABLE_OR_MAJOR = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

export function isMajor(mint: string): boolean {
  return STABLE_OR_MAJOR.has(mint);
}

export function isHardToSell(mint: string, valueUsd: number, p: TokenPrice | undefined, nowSec: number): boolean {
  if (!p || STABLE_OR_MAJOR.has(mint)) return false;
  const reserve = p.reserveUsd ?? null;
  if (reserve !== null && (reserve < MIN_RESERVE_USD || valueUsd > reserve * MAX_SHARE_OF_RESERVE)) return true;
  if (p.lastTrade && nowSec - p.lastTrade > STALE_TRADE_SECONDS) return true;
  return false;
}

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
    // xdr (IMF drawing rights) and vef (retired bolívar) aren't currencies people hold.
    .filter(([code, r]) => r?.type === "fiat" && typeof r.value === "number" && r.value > 0 && !["xdr", "vef"].includes(code))
    .map(([code, r]) => ({ code, name: r.name, unit: r.unit, perUsd: r.value / usd }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function buildPortfolio(args: {
  address: string;
  holdings: Holding[];
  prices: Map<string, TokenPrice>;
  info: Map<string, TokenInfo>;
  fiat: Fiat;
  security?: Map<string, TokenSecurity>;
  sample?: boolean;
  nowSec?: number;
}): Portfolio {
  const nowSec = args.nowSec ?? Math.floor(Date.now() / 1000);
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
    const longTail = !isSol && priceUsd !== null && (!i?.coingeckoId || (mcap !== null && mcap < LONG_TAIL_MCAP_USD));
    let hardToSell = priceUsd !== null && isHardToSell(h.mint, priceUsd * h.amount, p, nowSec);
    // Risk warnings only for small tokens: big, well-known ones would just add noise.
    let risk: Risk | null = null;
    if (priceUsd !== null && !STABLE_OR_MAJOR.has(h.mint) && (longTail || hardToSell)) {
      risk = assessRisk({
        reserveUsd: p?.reserveUsd,
        volume24hUsd: p?.volume24hUsd,
        pool: i?.pool,
        security: args.security?.get(h.mint),
        nowSec,
      });
      if (risk) {
        // A possible honeypot can't be sold, so it can't count toward what you own.
        if (risk.reasons.some((r) => r.kind === "honeypot")) hardToSell = true;
        risk = { ...risk, reasons: risk.reasons.map((r) => (r.money && r.value != null ? { ...r, value: r.value * fiat.perUsd } : r)) };
      }
    }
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
      longTail,
      hardToSell,
      risk,
    };
  });

  const usdValue = (r: Row) => (r.value ?? 0) / fiat.perUsd;
  const byValue = (a: Row, b: Row) => (b.value ?? 0) - (a.value ?? 0);
  const withPrice = rows.filter((r) => r.value !== null);
  const dust = withPrice.filter((r) => usdValue(r) < DUST_USD);
  const notDust = withPrice.filter((r) => usdValue(r) >= DUST_USD);
  const priced = notDust.filter((r) => !r.hardToSell).sort(byValue);
  const hardToSell = notDust.filter((r) => r.hardToSell).sort(byValue);
  const unpriced = rows.filter((r) => r.value === null);
  const total = priced.reduce((s, r) => s + (r.value ?? 0), 0);
  const change24h = priced.reduce((s, r) => s + (r.change24h ?? 0), 0);
  const before = total - change24h;
  return {
    address,
    wallets: address.split(","),
    currency: { code: fiat.code, name: fiat.name, unit: fiat.unit },
    total,
    change24h,
    change24hPct: before > 0 ? (change24h / before) * 100 : null,
    rows: priced,
    unpriced,
    hardToSell,
    dustCount: dust.length,
    riskyCount: priced.filter((r) => r.risk?.level === "high").length,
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
