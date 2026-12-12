// Risk check for small tokens. Pure functions, no network.
// It looks at on-chain signals CoinGecko gives us and turns them into plain warnings.
// This is a warning to look closer, never a verdict or financial advice.

export type PoolStats = {
  createdAt: number | null; // unix seconds the token's main pool started
  priceChange24hPct: number | null;
  buys24h: number | null;
  sells24h: number | null;
};

export type TokenSecurity = {
  gtScore: number | null; // GeckoTerminal trust score, 0 to 100
  top10Pct: number | null; // share of supply held by the 10 biggest wallets
  holders: number | null;
  mintAuthority: boolean | null; // creator can still make more tokens
  freezeAuthority: boolean | null; // creator can freeze tokens in your wallet
  honeypot: boolean | null; // flagged as possibly impossible to sell
};

export type RiskKind =
  | "honeypot"
  | "freeze"
  | "mint"
  | "concentrated"
  | "fewHolders"
  | "thin"
  | "quiet"
  | "new"
  | "crash"
  | "sellers"
  | "lowScore";

// money values are US dollars here; buildPortfolio turns them into the chosen currency.
export type RiskReason = { kind: RiskKind; value?: number; money?: boolean };
export type Risk = { level: "high" | "caution"; score: number; reasons: RiskReason[] };

const WEIGHT: Record<RiskKind, number> = {
  honeypot: 3, freeze: 3, mint: 1, concentrated: 1, fewHolders: 1, thin: 1, quiet: 1, new: 1, crash: 1, sellers: 1, lowScore: 1,
};

export const THIN_RESERVE_USD = 5_000;
export const QUIET_VOLUME_USD = 500;
export const NEW_POOL_SECONDS = 3 * 86400;

export function assessRisk(args: {
  reserveUsd?: number | null;
  volume24hUsd?: number | null;
  pool?: PoolStats | null;
  security?: TokenSecurity | null;
  nowSec: number;
}): Risk | null {
  const { reserveUsd, volume24hUsd, pool, security: s, nowSec } = args;
  const reasons: RiskReason[] = [];
  const extra: Partial<Record<RiskKind, number>> = {};

  if (s?.honeypot) reasons.push({ kind: "honeypot" });
  if (s?.freezeAuthority) reasons.push({ kind: "freeze" });
  if (s?.mintAuthority) reasons.push({ kind: "mint" });
  if (s?.top10Pct != null && s.top10Pct >= 60) reasons.push({ kind: "concentrated", value: s.top10Pct });
  if (s?.holders != null && s.holders > 0 && s.holders < 100) reasons.push({ kind: "fewHolders", value: s.holders });
  if (reserveUsd != null && reserveUsd < THIN_RESERVE_USD) reasons.push({ kind: "thin", value: reserveUsd, money: true });
  if (volume24hUsd != null && volume24hUsd < QUIET_VOLUME_USD) reasons.push({ kind: "quiet", value: volume24hUsd, money: true });
  if (pool?.createdAt && nowSec - pool.createdAt < NEW_POOL_SECONDS) {
    const age = Math.max(0, nowSec - pool.createdAt);
    reasons.push({ kind: "new", value: age });
    if (age < 86400) extra.new = 1;
  }
  if (pool?.priceChange24hPct != null && pool.priceChange24hPct <= -30) {
    reasons.push({ kind: "crash", value: -pool.priceChange24hPct });
    if (pool.priceChange24hPct <= -50) extra.crash = 1;
  }
  if (pool?.sells24h != null && pool?.buys24h != null && pool.sells24h >= 20 && pool.sells24h >= 3 * Math.max(1, pool.buys24h)) {
    reasons.push({ kind: "sellers", value: Math.round(pool.sells24h / Math.max(1, pool.buys24h)) });
  }
  if (s?.gtScore != null && s.gtScore < 30) reasons.push({ kind: "lowScore", value: Math.round(s.gtScore) });

  // Low trading alone is common for small tokens and not worth a badge.
  if (!reasons.length || reasons.every((r) => r.kind === "quiet")) return null;
  const score = reasons.reduce((t, r) => t + WEIGHT[r.kind] + (extra[r.kind] ?? 0), 0);
  // Most serious first.
  reasons.sort((a, b) => WEIGHT[b.kind] + (extra[b.kind] ?? 0) - (WEIGHT[a.kind] + (extra[a.kind] ?? 0)));
  return { level: score >= 3 ? "high" : "caution", score, reasons };
}

// "yes"/"no"/address/boolean from the API into a boolean.
export function authorityFlag(x: unknown): boolean | null {
  if (x === null || x === undefined || x === "") return null;
  if (typeof x === "boolean") return x;
  const s = String(x).trim().toLowerCase();
  if (s === "no" || s === "false" || s === "none" || s === "unknown") return s === "unknown" ? null : false;
  return true;
}
