// Watchlist: tokens someone follows without a wallet. Saved only in their browser.
export const WATCH_KEY = "lw-watchlist";
export const MAX_WATCH = 20;
export const WATCH_EVENT = "lw-watchlist-changed";

export type WatchItem = { mint: string; symbol: string; name: string };

export type FoundToken = WatchItem & {
  image: string | null;
  liquidityUsd: number | null;
  listed?: boolean; // has its own CoinGecko coin page
  lookalike?: boolean; // shares its symbol with a listed or bigger token in the results, so it could be a copy
};

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function isItem(x: any): x is WatchItem {
  return x && typeof x.mint === "string" && SOLANA_ADDRESS.test(x.mint) && typeof x.symbol === "string" && typeof x.name === "string";
}

export function parseWatchlist(raw: string | null): WatchItem[] {
  if (!raw) return [];
  try {
    const xs = JSON.parse(raw);
    if (!Array.isArray(xs)) return [];
    const seen = new Set<string>();
    const out: WatchItem[] = [];
    for (const x of xs) {
      if (!isItem(x) || seen.has(x.mint)) continue;
      seen.add(x.mint);
      out.push({ mint: x.mint, symbol: x.symbol.slice(0, 20), name: x.name.slice(0, 60) });
      if (out.length >= MAX_WATCH) break;
    }
    return out;
  } catch {
    return [];
  }
}

// Adds a token to the end, unless it's already there or the list is full.
export function addToWatchlist(list: WatchItem[], item: WatchItem): WatchItem[] {
  if (list.some((x) => x.mint === item.mint) || list.length >= MAX_WATCH) return list;
  return [...list, { mint: item.mint, symbol: item.symbol, name: item.name }];
}

export function removeFromWatchlist(list: WatchItem[], mint: string): WatchItem[] {
  return list.filter((x) => x.mint !== mint);
}

const num = (x: any): number | null => (x === null || x === undefined || x === "" || isNaN(Number(x)) ? null : Number(x));

// Turns CoinGecko's on-chain pool search (GET /onchain/search/pools?include=base_token,quote_token)
// into a short list of tokens, most-traded first. A token can sit in many pools, so it keeps
// the deepest pool's liquidity for each token. Tokens that only appear as the "other side" of a
// pool (like SOL or USDC) are kept only when they match what was typed.
export function tokensFromPoolSearch(json: any, query: string, limit = 8): FoundToken[] {
  const q = query.trim().toLowerCase();
  const tokens = new Map<string, any>();
  for (const inc of json?.included ?? []) if (inc?.type === "token" && inc.attributes?.address) tokens.set(inc.id, inc.attributes);
  const best = new Map<string, FoundToken>();
  for (const pool of json?.data ?? []) {
    const liq = num(pool?.attributes?.reserve_in_usd);
    const sides = [
      { id: pool?.relationships?.base_token?.data?.id, base: true },
      { id: pool?.relationships?.quote_token?.data?.id, base: false },
    ];
    for (const s of sides) {
      const t = s.id ? tokens.get(s.id) : null;
      if (!t || !SOLANA_ADDRESS.test(t.address)) continue;
      const symbol = String(t.symbol ?? "").trim();
      const name = String(t.name ?? symbol).trim();
      const matches = symbol.toLowerCase().includes(q) || name.toLowerCase().includes(q) || t.address === query.trim();
      if (!s.base && !matches) continue;
      const prev = best.get(t.address);
      if (prev && (prev.liquidityUsd ?? 0) >= (liq ?? 0)) continue;
      best.set(t.address, {
        mint: t.address,
        symbol: symbol || "?",
        name: name || symbol || "Unknown token",
        image: t.image_url && t.image_url !== "missing.png" ? t.image_url : null,
        liquidityUsd: liq,
        listed: !!t.coingecko_coin_id,
      });
    }
  }
  const all = [...best.values()];
  const exact = (t: FoundToken) => (t.symbol.toLowerCase() === q ? 1 : 0);
  all.sort((a, b) => exact(b) - exact(a) || (b.listed ? 1 : 0) - (a.listed ? 1 : 0) || (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));
  const top = all.slice(0, limit);
  const seenSymbol = new Set<string>();
  // The token with its own CoinGecko listing counts as the original; pool size alone can be faked.
  const rank = (t: FoundToken) => (t.listed ? 1 : 0);
  for (const t of [...top].sort((a, b) => rank(b) - rank(a) || (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))) {
    const k = t.symbol.toLowerCase();
    if (seenSymbol.has(k)) t.lookalike = true;
    seenSymbol.add(k);
  }
  return top;
}
