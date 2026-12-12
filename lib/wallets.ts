// Several wallets can be added together: the address field (and the ?address= link)
// takes up to MAX_WALLETS Solana addresses separated by commas or spaces.
import { isSolanaAddress } from "./valuation.ts";

export const MAX_WALLETS = 5;

/** The list of wallets in `raw`, or null if any part isn't a Solana address or there are too many. */
export function parseWallets(raw: string): string[] | null {
  const parts = raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const unique = [...new Set(parts)];
  if (unique.length === 0 || unique.length > MAX_WALLETS) return null;
  return unique.every(isSolanaAddress) ? unique : null;
}

/** What to say when an address list is rejected. */
export function walletsError(raw: string): string {
  const n = new Set(raw.split(/[\s,;]+/).filter(Boolean)).size;
  if (n > MAX_WALLETS) return `You can add up to ${MAX_WALLETS} wallets at once.`;
  return n > 1 ? "One of those doesn't look like a Solana wallet address." : "That doesn't look like a Solana wallet address.";
}

export function shortAddress(a: string) {
  return a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}

/** "86xC…2MMY" for one wallet, "3 wallets" for several. */
export function walletLabel(wallets: string[]) {
  return wallets.length === 1 ? shortAddress(wallets[0]) : `${wallets.length} wallets`;
}
