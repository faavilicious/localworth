// Price alerts live only in the visitor's browser (localStorage). No account, nothing stored on a server.

export type AlertDir = "above" | "below";
export type PriceAlert = {
  id: string;
  mint: string;
  symbol: string;
  currency: string; // e.g. "ngn"
  dir: AlertDir;
  target: number; // price per token, in `currency`
  createdAt: number; // ms
  firedAt?: number; // ms, set once the price reached the target
};

export const MAX_ALERTS = 20;
export const ALERTS_KEY = "lw-alerts";
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// Read saved alerts, dropping anything malformed (old versions, hand edits).
export function parseAlerts(raw: string | null): PriceAlert[] {
  if (!raw) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const out: PriceAlert[] = [];
  for (const a of list as any[]) {
    if (!a || typeof a !== "object") continue;
    if (typeof a.id !== "string" || !BASE58.test(a.mint ?? "")) continue;
    if (a.dir !== "above" && a.dir !== "below") continue;
    if (typeof a.target !== "number" || !isFinite(a.target) || a.target <= 0) continue;
    if (typeof a.currency !== "string" || !/^[a-z]{3,4}$/.test(a.currency)) continue;
    out.push({
      id: a.id,
      mint: a.mint,
      symbol: String(a.symbol ?? "").replace(/[^A-Za-z0-9$_-]/g, "").slice(0, 12) || "token",
      currency: a.currency,
      dir: a.dir,
      target: a.target,
      createdAt: typeof a.createdAt === "number" ? a.createdAt : Date.now(),
      firedAt: typeof a.firedAt === "number" ? a.firedAt : undefined,
    });
  }
  return out.slice(0, MAX_ALERTS);
}

// "1,234.5" or "1 234,5"-style input from a text box. Returns null if it isn't a positive number.
export function parseTarget(s: string): number | null {
  const t = s.trim().replace(/[\s,]/g, "");
  if (!/^\d*\.?\d+(e-?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return isFinite(n) && n > 0 ? n : null;
}

export function reached(a: Pick<PriceAlert, "dir" | "target">, price: number | null | undefined): boolean {
  if (price === null || price === undefined || !isFinite(price)) return false;
  return a.dir === "above" ? price >= a.target : price <= a.target;
}

// Alerts still waiting, grouped by currency, so each currency needs one price request.
export function pendingByCurrency(alerts: PriceAlert[]): Map<string, string[]> {
  const m = new Map<string, Set<string>>();
  for (const a of alerts) {
    if (a.firedAt) continue;
    if (!m.has(a.currency)) m.set(a.currency, new Set());
    m.get(a.currency)!.add(a.mint);
  }
  return new Map([...m].map(([c, s]) => [c, [...s]]));
}

// Mark alerts whose price reached the target. Returns the updated list and the ones that just fired.
export function checkAlerts(
  alerts: PriceAlert[],
  prices: Record<string, Record<string, number | null>>, // currency -> mint -> price
  now: number,
): { alerts: PriceAlert[]; fired: PriceAlert[] } {
  const fired: PriceAlert[] = [];
  const next = alerts.map((a) => {
    if (a.firedAt) return a;
    if (!reached(a, prices[a.currency]?.[a.mint])) return a;
    const f = { ...a, firedAt: now };
    fired.push(f);
    return f;
  });
  return { alerts: next, fired };
}
