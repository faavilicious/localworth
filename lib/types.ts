import type { PoolStats, Risk } from "./risk";
export type Holding = { mint: string; amount: number; decimals: number };

export type TokenPrice = {
  usd: number | null;
  change24hPct: number | null;
  marketCapUsd: number | null;
  reserveUsd?: number | null; // money sitting in the token's trading pools (liquidity)
  volume24hUsd?: number | null;
  lastTrade?: number | null; // unix seconds
};

export type TokenInfo = {
  mint: string;
  name: string | null;
  symbol: string | null;
  image: string | null;
  coingeckoId: string | null;
  topPool: string | null;
  pool?: PoolStats | null; // stats of the top trading pool, for the risk check
};

export type Fiat = { code: string; name: string; unit: string; perUsd: number };

export type Row = {
  mint: string;
  name: string;
  symbol: string;
  image: string | null;
  amount: number;
  price: number | null; // in the chosen currency
  value: number | null; // in the chosen currency
  change24hPct: number | null;
  change24h: number | null; // in the chosen currency
  longTail: boolean;
  hardToSell?: boolean;
  risk?: Risk | null; // warning signs for small tokens; money values in the chosen currency
};

export type Portfolio = {
  address: string; // one address, or several joined with commas
  wallets: string[];
  currency: Omit<Fiat, "perUsd">;
  total: number;
  change24h: number;
  change24hPct: number | null;
  rows: Row[]; // priced tokens, largest first
  unpriced: Row[]; // tokens CoinGecko had no price for
  hardToSell: Row[]; // priced, but too little trading to sell at that price; not counted in total
  dustCount: number; // tokens worth less than one US cent in total, hidden
  riskyCount: number; // priced tokens with a "high" risk warning
  fetchedAt: string;
  sample: boolean;
};

export type HistoryPoint = { t: number; value: number };
