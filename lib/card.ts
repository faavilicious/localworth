// The words and numbers that go on the shareable wallet card. Kept separate from the
// image code so it can be tested.
import type { Portfolio } from "./types";
import { money } from "../components/format.ts";
import { safeSymbol } from "./summary.ts";
import { shortAddress, walletLabel } from "./wallets.ts";

export { shortAddress };

export type CardFacts = {
  label: string; // "Wallet value in Nigerian Naira"
  total: string; // "NGN 139,121,289"
  change: string; // "+1.39% (NGN 1,907,905) in 24 hours"
  up: boolean;
  top: { symbol: string; share: string }[]; // biggest holdings, up to 3
  tokens: string; // "27 tokens priced"
  wallet: string; // "86xC…2MMY" or "3 wallets"
  walletTitle: string; // "Solana wallet", or "Solana" before "3 wallets"
};

export function cardFacts(p: Portfolio): CardFacts {
  const { code, unit, name } = p.currency;
  const up = p.change24h >= 0;
  const pctText = p.change24hPct == null ? "" : `${up ? "+" : "-"}${Math.abs(p.change24hPct).toFixed(2)}% `;
  const top =
    p.total > 0
      ? p.rows.slice(0, 3).map((r) => {
          const share = ((r.value ?? 0) / p.total) * 100;
          return { symbol: safeSymbol(r.symbol), share: share >= 1 ? `${Math.round(share)}%` : "<1%" };
        })
      : [];
  const wallets = p.wallets?.length ? p.wallets : [p.address];
  const many = wallets.length > 1;
  return {
    label: `${many ? "Value of these wallets" : "Wallet value"} in ${name || code.toUpperCase()}`,
    total: money(p.total, code, unit),
    change: `${pctText}(${up ? "+" : "-"}${money(Math.abs(p.change24h), code, unit)}) in 24 hours`,
    up,
    top,
    tokens: `${p.rows.length} token${p.rows.length === 1 ? "" : "s"} priced`,
    wallet: walletLabel(wallets),
    walletTitle: many ? "Solana" : "Solana wallet",
  };
}
