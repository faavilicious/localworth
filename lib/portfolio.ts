import "server-only";
import { getFiatCurrencies, getOnchainPrices, getTokenInfo, getTokenSecurity } from "./coingecko";
import { getHoldingsMany } from "./solana";
import { buildPortfolio, isMajor, DUST_USD, LONG_TAIL_MCAP_USD } from "./valuation";
import { getConfig } from "./config";
import type { Portfolio } from "./types";

const SECURITY_LOOKUPS = 12;

export class BadInput extends Error {}

// Reads the wallet (or several, added together) from Solana, prices it with CoinGecko
// and adds the risk check.
export async function loadPortfolio(wallets: string[], currency: string): Promise<Portfolio & { pools: Record<string, string> }> {
  const address = wallets.join(",");
  const [holdings, fiats] = await Promise.all([getHoldingsMany(wallets), getFiatCurrencies()]);
  const fiat = fiats.find((f) => f.code === currency);
  if (!fiat) throw new BadInput(`Currency "${currency}" isn't supported.`);
  const mints = holdings.map((h) => h.mint);
  const [prices, info] = mints.length
    ? await Promise.all([getOnchainPrices(mints), getTokenInfo(mints)])
    : [new Map(), new Map()];
  // Safety facts for the biggest small tokens (one call each, cached for hours).
  const candidates = holdings
    .filter((h) => !isMajor(h.mint) && prices.get(h.mint)?.usd != null)
    .filter((h) => !info.get(h.mint)?.coingeckoId || (prices.get(h.mint)?.marketCapUsd ?? 0) < LONG_TAIL_MCAP_USD)
    .map((h) => ({ mint: h.mint, usd: (prices.get(h.mint)!.usd ?? 0) * h.amount }))
    .filter((c) => c.usd >= DUST_USD)
    .sort((a, b) => b.usd - a.usd)
    .slice(0, SECURITY_LOOKUPS)
    .map((c) => c.mint);
  const security = candidates.length ? await getTokenSecurity(candidates) : new Map();
  const portfolio = buildPortfolio({ address, holdings, prices, info, fiat, security, sample: getConfig().mock });
  // The top pool lets the chart fall back to pool prices if needed.
  const pools = Object.fromEntries([...info.values()].filter((i) => i.topPool).map((i) => [i.mint, i.topPool as string]));
  return { ...portfolio, pools };
}
