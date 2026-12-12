import "server-only";
import { getConfig } from "./config";
import type { Fiat, TokenInfo, TokenPrice } from "./types";
import { authorityFlag, type PoolStats, type TokenSecurity } from "./risk";
import { fiatFromExchangeRates } from "./valuation";
import { mockCoinGecko } from "./mock";
import { tokensFromPoolSearch, type FoundToken } from "./watchlist";
import { closesFromOhlcv, type OhlcvPlan } from "./tokenview";

export class CoinGeckoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Every call goes through here, on the server, so the API key never reaches the browser.
async function cg(path: string, revalidateSeconds: number): Promise<any> {
  const cfg = getConfig();
  if (cfg.mock) return mockCoinGecko(path);
  if (!cfg.apiKey) throw new CoinGeckoError(500, "The server has no COINGECKO_API_KEY set.");
  const res = await fetch(cfg.baseUrl + path, {
    headers: { accept: "application/json", [cfg.keyHeader]: cfg.apiKey },
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) throw new CoinGeckoError(res.status, `CoinGecko ${path.split("?")[0]} failed (${res.status})`);
  return res.json();
}

function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

function pick(map: Record<string, any> | undefined, key: string) {
  if (!map) return undefined;
  if (key in map) return map[key];
  const lower = key.toLowerCase();
  for (const k of Object.keys(map)) if (k.toLowerCase() === lower) return map[k];
  return undefined;
}

const num = (x: any): number | null => (x === null || x === undefined || x === "" || isNaN(Number(x)) ? null : Number(x));

// On-chain DEX prices for any Solana token address, including small long-tail tokens
// that have no main CoinGecko listing. GET /onchain/simple/networks/solana/token_price/{addresses}
export async function getOnchainPrices(mints: string[]): Promise<Map<string, TokenPrice>> {
  const cfg = getConfig();
  const out = new Map<string, TokenPrice>();
  const batches = await Promise.all(
    chunk(mints, cfg.priceBatch).map((b) =>
      cg(
        `/onchain/simple/networks/solana/token_price/${b.join(",")}` +
          `?include_24hr_price_change=true&include_market_cap=true&mcap_fdv_fallback=true` +
          `&include_total_reserve_in_usd=true&include_24hr_vol=true`,
        60,
      ),
    ),
  );
  for (const json of batches) {
    const a = json?.data?.attributes ?? {};
    for (const [addr] of Object.entries<any>(a.token_prices ?? {})) {
      const mint = mints.find((m) => m.toLowerCase() === addr.toLowerCase()) ?? addr;
      out.set(mint, {
        usd: num(pick(a.token_prices, addr)),
        change24hPct: num(pick(a.h24_price_change_percentage, addr)),
        marketCapUsd: num(pick(a.market_cap_usd, addr)),
        reserveUsd: num(pick(a.total_reserve_in_usd, addr)),
        volume24hUsd: num(pick(a.h24_volume_usd, addr)),
        lastTrade: num(pick(a.last_trade_timestamp, addr)),
      });
    }
  }
  return out;
}

// Names, symbols, logos and the top trading pool. GET /onchain/networks/solana/tokens/multi/{addresses}
export async function getTokenInfo(mints: string[]): Promise<Map<string, TokenInfo>> {
  const cfg = getConfig();
  const out = new Map<string, TokenInfo>();
  const batches = await Promise.all(
    chunk(mints, cfg.infoBatch).map((b) =>
      cg(`/onchain/networks/solana/tokens/multi/${b.join(",")}?include=top_pools`, 600).catch(() => null),
    ),
  );
  for (const json of batches) {
    // With include=top_pools, the pools come back in "included": creation time, 24h price change, buys and sells.
    const pools = new Map<string, PoolStats>();
    for (const inc of json?.included ?? []) {
      if (inc?.type !== "pool") continue;
      const a = inc.attributes ?? {};
      const created = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN;
      pools.set(inc.id, {
        createdAt: isFinite(created) ? Math.floor(created / 1000) : null,
        priceChange24hPct: num(a.price_change_percentage?.h24),
        buys24h: num(a.transactions?.h24?.buys),
        sells24h: num(a.transactions?.h24?.sells),
      });
    }
    for (const t of json?.data ?? []) {
      const a = t?.attributes ?? {};
      if (!a.address) continue;
      const pool: string | undefined = t?.relationships?.top_pools?.data?.[0]?.id;
      out.set(a.address, {
        mint: a.address,
        name: a.name ?? null,
        symbol: a.symbol ?? null,
        image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        coingeckoId: a.coingecko_coin_id ?? null,
        topPool: pool ? pool.replace(/^solana_/, "") : null,
        pool: pool ? pools.get(pool) ?? null : null,
      });
    }
  }
  return out;
}

// About 80 world currencies. GET /exchange_rates (rates against BTC), converted to per-US-dollar.
export async function getFiatCurrencies(): Promise<Fiat[]> {
  return fiatFromExchangeRates(await cg(`/exchange_rates`, 600));
}

// Daily closing prices in USD for the last `days` days.
// Uses token OHLCV (Analyst plan and up); falls back to the token's top pool OHLCV (all plans).
export async function getDailyCloses(mint: string, days: number, topPool: string | null): Promise<[number, number][]> {
  const toSeries = (json: any): [number, number][] =>
    ((json?.data?.attributes?.ohlcv_list ?? []) as any[])
      .map((c) => [Number(c[0]), Number(c[4])] as [number, number])
      .filter(([t, c]) => isFinite(t) && isFinite(c))
      .sort((a, b) => a[0] - b[0]);
  try {
    return toSeries(
      await cg(`/onchain/networks/solana/tokens/${mint}/ohlcv/day?limit=${days}&currency=usd&include_empty_intervals=true`, 1800),
    );
  } catch (e) {
    if (!topPool) throw e;
    return toSeries(
      await cg(`/onchain/networks/solana/pools/${topPool}/ohlcv/day?limit=${days}&currency=usd&token=${mint}`, 1800),
    );
  }
}

// Price history in USD for any Solana token from on-chain trades, for the token lookup chart.
// Token OHLCV (Analyst plan and up) first, then the token's top pool OHLCV (all plans).
// Returns [unix ms, close in USD] pairs, oldest first.
export async function getTokenCloses(mint: string, plan: OhlcvPlan, topPool: string | null): Promise<[number, number][]> {
  const q = `aggregate=${plan.aggregate}&limit=${plan.limit}&currency=usd&include_empty_intervals=true`;
  const ttl = plan.timeframe === "minute" ? 120 : 900;
  try {
    const out = closesFromOhlcv(
      (await cg(`/onchain/networks/solana/tokens/${mint}/ohlcv/${plan.timeframe}?${q}`, ttl))?.data?.attributes?.ohlcv_list,
    );
    if (out.length >= 2 || !topPool) return out;
  } catch (e) {
    if (!topPool) throw e;
  }
  return closesFromOhlcv(
    (await cg(`/onchain/networks/solana/pools/${topPool}/ohlcv/${plan.timeframe}?${q}&token=${mint}`, ttl))?.data?.attributes
      ?.ohlcv_list,
  );
}

// Price history of a listed coin (SOL, BTC, USDC, USDT) straight in the chosen currency.
// GET /coins/{id}/market_chart?vs_currency=ngn&days=7 . Returns [unix ms, price] pairs.
export async function getMarketChart(coinId: string, vsCurrency: string, days: number): Promise<[number, number][]> {
  const json = await cg(
    `/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=${encodeURIComponent(vsCurrency)}&days=${days}`,
    days <= 1 ? 300 : 1800,
  );
  return (json?.prices ?? []) as [number, number][];
}

// Safety facts for one token: trust score, how concentrated the holders are, whether the
// creator can still mint or freeze, and honeypot flags. GET /onchain/networks/solana/tokens/{address}/info
// One call per token, so we only ask for a handful of the biggest small tokens, and cache for 6 hours.
export async function getTokenSecurity(mints: string[]): Promise<Map<string, TokenSecurity>> {
  const out = new Map<string, TokenSecurity>();
  await Promise.all(
    mints.map(async (mint) => {
      try {
        const a = (await cg(`/onchain/networks/solana/tokens/${mint}/info`, 21600))?.data?.attributes ?? {};
        const hp = a.is_honeypot;
        out.set(mint, {
          gtScore: num(a.gt_score),
          top10Pct: num(a.holders?.distribution_percentage?.top_10),
          holders: num(a.holders?.count),
          mintAuthority: authorityFlag(a.mint_authority),
          freezeAuthority: authorityFlag(a.freeze_authority),
          honeypot: hp === true || hp === "yes" ? true : hp === false || hp === "no" ? false : null,
        });
      } catch {
        // Not fatal: the risk check just has fewer facts for this token.
      }
    }),
  );
  return out;
}

// Find Solana tokens by name or symbol, for the watchlist. GET /onchain/search/pools
export async function searchSolanaTokens(query: string): Promise<FoundToken[]> {
  const json = await cg(
    `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token&page=1`,
    300,
  );
  return tokensFromPoolSearch(json, query);
}
