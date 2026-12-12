export type Holding = { mint: string; amount: number; decimals: number };

export type TokenPrice = { usd: number | null; change24hPct: number | null; marketCapUsd: number | null };

export type TokenInfo = {
  mint: string;
  name: string | null;
  symbol: string | null;
  image: string | null;
  coingeckoId: string | null;
  topPool: string | null;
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
};

export type Portfolio = {
  address: string;
  currency: Omit<Fiat, "perUsd">;
  total: number;
  change24h: number;
  change24hPct: number | null;
  rows: Row[]; // priced tokens, largest first
  unpriced: Row[]; // tokens CoinGecko had no price for
  fetchedAt: string;
  sample: boolean;
};

export type HistoryPoint = { t: number; value: number };
