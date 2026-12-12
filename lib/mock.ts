// SAMPLE DATA ONLY. Used when LOCALWORTH_MOCK=1, so the app can run with no API key
// and no internet (for local testing). Prices and rates here are made-up examples,
// not real market data. With a real key, none of this is used.

export const SAMPLE_WALLET = "LocaLWorthSampLeWaLLet1111111111111111111111";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TINY = "TinyLongTaiLSampLeToken1111111111111111111";
const NOPRICE = "NoPriceSampLeToken11111111111111111111111";
const DEAD = "DeadSampLeToken1111111111111111111111111111";
const WSOL = "So11111111111111111111111111111111111111112";

const TOKENS: Record<string, { name: string; symbol: string; usd: number; ch: number; mcap: number; cgId: string | null; amount: number; decimals: number; reserve?: number }> = {
  [WSOL]: { name: "Wrapped SOL", symbol: "SOL", usd: 140, ch: 2.4, mcap: 7e10, cgId: "solana", amount: 0, decimals: 9 },
  [USDC]: { name: "USD Coin", symbol: "USDC", usd: 1, ch: 0.01, mcap: 9e9, cgId: "usd-coin", amount: 250, decimals: 6 },
  [JUP]: { name: "Jupiter", symbol: "JUP", usd: 0.55, ch: -3.1, mcap: 1.5e9, cgId: "jupiter-exchange-solana", amount: 400, decimals: 6 },
  [BONK]: { name: "Bonk", symbol: "Bonk", usd: 0.000018, ch: 6.5, mcap: 1.4e9, cgId: "bonk", amount: 5_000_000, decimals: 5 },
  [TINY]: { name: "Tiny Sample Coin", symbol: "TINY", usd: 0.0042, ch: 18.2, mcap: 350_000, cgId: null, amount: 20_000, decimals: 6, reserve: 40_000 },
  [DEAD]: { name: "Dead Sample Coin", symbol: "DEAD", usd: 0.05, ch: 0, mcap: 50_000, cgId: null, amount: 10_000_000, decimals: 6, reserve: 300 },
};

export function mockRpc(method: string, params: unknown[]): any {
  if (method === "getBalance") return { value: 3.25 * 1e9 };
  if (method === "getTokenAccountsByOwner") {
    const program = (params[1] as any)?.programId;
    if (program !== "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") return { value: [] };
    const acct = (mint: string, amount: number, decimals: number) => ({
      account: { data: { parsed: { info: { mint, tokenAmount: { uiAmountString: String(amount), decimals } } } } },
    });
    return {
      value: [
        ...Object.entries(TOKENS)
          .filter(([m]) => m !== WSOL)
          .map(([m, t]) => acct(m, t.amount, t.decimals)),
        acct(NOPRICE, 77, 6),
        acct("SampLeNFT1111111111111111111111111111111111", 1, 0), // NFT, skipped
      ],
    };
  }
  throw new Error("mock: unknown RPC " + method);
}

const FIAT: Record<string, [string, string, number]> = {
  usd: ["US Dollar", "$", 1],
  eur: ["Euro", "€", 0.86],
  gbp: ["British Pound Sterling", "£", 0.75],
  ngn: ["Nigerian Naira", "₦", 1450],
  inr: ["Indian Rupee", "₹", 88],
  mxn: ["Mexican Peso", "$", 18.4],
  brl: ["Brazil Real", "R$", 5.4],
  kes: ["Kenyan Shilling", "KSh", 129],
  ghs: ["Ghanaian Cedi", "GH₵", 11.5],
  zar: ["South African Rand", "R", 17.3],
  php: ["Philippine Peso", "₱", 58],
  jpy: ["Japanese Yen", "¥", 152],
  cad: ["Canadian Dollar", "CA$", 1.39],
  aud: ["Australian Dollar", "A$", 1.52],
};

function series(usd: number, ch: number): number[][] {
  const now = Math.floor(Date.now() / 86400000) * 86400;
  const out: number[][] = [];
  for (let i = 6; i >= 0; i--) {
    const wobble = 1 + Math.sin(i * 1.7 + usd) * 0.04;
    const drift = 1 - (ch / 100) * (i / 6);
    const c = usd * wobble * drift;
    out.push([now - i * 86400, c, c, c, c, 1000]);
  }
  out[out.length - 1][4] = usd;
  return out.reverse(); // CoinGecko returns newest first
}

export function mockCoinGecko(path: string): any {
  const [p] = path.split("?");
  if (p === "/exchange_rates") {
    const btcUsd = 100000;
    const rates: Record<string, any> = { btc: { name: "Bitcoin", unit: "BTC", value: 1, type: "crypto" } };
    for (const [code, [name, unit, perUsd]] of Object.entries(FIAT)) rates[code] = { name, unit, value: perUsd * btcUsd, type: "fiat" };
    return { rates };
  }
  const mc = p.match(/^\/coins\/([^/]+)\/market_chart$/);
  if (mc) {
    const q = new URLSearchParams(path.split("?")[1] ?? "");
    const vs = (q.get("vs_currency") || "usd").toLowerCase();
    const days = Number(q.get("days")) || 7;
    const perUsd = vs === "usd" ? 1 : FIAT[vs]?.[2];
    if (!perUsd) throw new Error("unsupported vs_currency");
    const base: Record<string, number> = { solana: 140, bitcoin: 100000, ethereum: 3500, "usd-coin": 1, tether: 1 };
    const usd = base[mc[1]] ?? 1;
    const stable = usd === 1;
    const now = Date.now();
    const n = days <= 1 ? 288 : days * 24;
    const prices = Array.from({ length: n }, (_, i) => {
      const t = now - (n - 1 - i) * ((days * 86400e3) / n);
      const wave = Math.sin(i / 9) * 0.03 + i / n / 40;
      // A dollar coin stays near $1, so in another currency it only moves with that currency's rate.
      const rate = vs === "usd" ? 1 : perUsd * (1 + Math.sin(i / 23) * 0.004);
      return [t, stable ? rate * (1 + Math.sin(i / 5) * 0.0005) : usd * (1 + wave) * rate];
    });
    return { prices };
  }
  let m = p.match(/^\/onchain\/simple\/networks\/solana\/token_price\/(.+)$/);
  if (m) {
    const addrs = m[1].split(",").filter((a) => TOKENS[a]);
    const o = (f: (t: (typeof TOKENS)[string]) => number) => Object.fromEntries(addrs.map((a) => [a, String(f(TOKENS[a]))]));
    return {
      data: {
        type: "simple_token_price",
        attributes: {
          token_prices: o((t) => t.usd),
          h24_price_change_percentage: o((t) => t.ch),
          market_cap_usd: o((t) => t.mcap),
          total_reserve_in_usd: o((t) => t.reserve ?? t.mcap / 10),
        },
      },
    };
  }
  m = p.match(/^\/onchain\/networks\/solana\/tokens\/multi\/(.+)$/);
  if (m) {
    const now = Date.now();
    return {
      included: m[1]
        .split(",")
        .filter((a) => TOKENS[a])
        .map((a) => ({
          id: "solana_pool" + a.slice(0, 6),
          type: "pool",
          attributes: {
            // TINY's pool is less than a day old and its price dropped hard: the risk check should flag it.
            pool_created_at: new Date(a === TINY ? now - 20 * 3600e3 : now - 400 * 86400e3).toISOString(),
            price_change_percentage: { h24: String(a === TINY ? -42 : TOKENS[a].ch) },
            transactions: { h24: { buys: 120, sells: 140 } },
          },
        })),
      data: m[1]
        .split(",")
        .filter((a) => TOKENS[a])
        .map((a) => ({
          id: "solana_" + a,
          type: "token",
          attributes: { address: a, name: TOKENS[a].name, symbol: TOKENS[a].symbol, image_url: null, coingecko_coin_id: TOKENS[a].cgId },
          relationships: { top_pools: { data: [{ id: "solana_pool" + a.slice(0, 6), type: "pool" }] } },
        })),
    };
  }
  m = p.match(/^\/onchain\/networks\/solana\/tokens\/([^/]+)\/info$/);
  if (m && TOKENS[m[1]]) {
    const risky = m[1] === TINY;
    return {
      data: {
        attributes: {
          gt_score: risky ? 21.5 : 80,
          holders: { count: risky ? 64 : 50000, distribution_percentage: { top_10: risky ? "78.2" : "20" } },
          mint_authority: risky ? "yes" : "no",
          freeze_authority: "no",
          is_honeypot: "no",
        },
      },
    };
  }
  m = p.match(/^\/onchain\/networks\/solana\/tokens\/([^/]+)\/ohlcv\/day$/);
  if (m && TOKENS[m[1]]) return { data: { attributes: { ohlcv_list: series(TOKENS[m[1]].usd, TOKENS[m[1]].ch) } } };
  m = p.match(/^\/onchain\/networks\/solana\/(?:tokens|pools)\/([^/]+)\/ohlcv\/(hour|minute)$/);
  if (m) {
    const q = new URLSearchParams(path.split("?")[1] ?? "");
    const mint = TOKENS[m[1]] ? m[1] : q.get("token") || "";
    const t = TOKENS[mint];
    if (!t) throw Object.assign(new Error("mock: no sample data for " + p), { status: 404 });
    const step = (m[2] === "minute" ? 60 : 3600) * (Number(q.get("aggregate")) || 1);
    const n = Number(q.get("limit")) || 100;
    const now = Math.floor(Date.now() / 1000 / step) * step;
    const list = Array.from({ length: n }, (_, i) => {
      const c = t.usd * (1 + Math.sin(i / 7 + t.usd) * 0.05 - (t.ch / 100) * (i / n));
      return [now - i * step, c, c, c, i === 0 ? t.usd : c, 1000];
    });
    return { data: { attributes: { ohlcv_list: list } } };
  }
  if (p === "/onchain/search/pools") {
    const q = (new URLSearchParams(path.split("?")[1]).get("query") || "").toLowerCase();
    const hits = Object.entries(TOKENS).filter(([, t]) => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
    return {
      data: hits.map(([a, t]) => ({
        id: "solana_pool" + a.slice(0, 6),
        type: "pool",
        attributes: { reserve_in_usd: String(t.reserve ?? t.mcap / 10) },
        relationships: { base_token: { data: { id: "solana_" + a } }, quote_token: { data: { id: "solana_" + WSOL } } },
      })),
      included: [...hits, [WSOL, TOKENS[WSOL]] as const].map(([a, t]) => ({
        id: "solana_" + a,
        type: "token",
        attributes: { address: a, name: t.name, symbol: t.symbol, image_url: null },
      })),
    };
  }
  throw Object.assign(new Error("mock: no sample data for " + p), { status: 404 });
}
