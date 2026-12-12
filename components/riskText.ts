import type { RiskReason } from "@/lib/risk";
import { money } from "./format";

function age(seconds: number) {
  const h = Math.round(seconds / 3600);
  if (h < 1) return "less than an hour";
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"}`;
  return `${Math.round(h / 24)} days`;
}

// Plain-words version of each warning sign. Money values are already in the chosen currency.
export function riskText(r: RiskReason, code: string, unit: string): string {
  const v = r.value ?? 0;
  switch (r.kind) {
    case "honeypot":
      return "Flagged as a possible honeypot: people who buy it may not be able to sell it.";
    case "freeze":
      return "Its creator can still freeze the tokens in your wallet.";
    case "mint":
      return "Its creator can still make more of it, which can push the price down.";
    case "concentrated":
      return `The 10 biggest wallets hold ${Math.round(v)}% of it, so a few people can move the price.`;
    case "fewHolders":
      return `Only about ${Math.round(v)} wallets hold it.`;
    case "thin":
      return `Only ${money(v, code, unit)} sits in its trading pools, so selling even a little can drop the price.`;
    case "quiet":
      if (v < 0.01) return "Nobody traded it in the last 24 hours.";
      return `Only ${money(v, code, unit)} of it was traded in the last 24 hours.`;
    case "new":
      return `It started trading ${age(v)} ago. Many new tokens fail in their first days.`;
    case "crash":
      return `Its price fell ${Math.round(v)}% in the last 24 hours.`;
    case "sellers":
      return `Today there were about ${v} sales for every purchase.`;
    case "lowScore":
      return `GeckoTerminal gives it a low trust score: ${v} out of 100.`;
  }
}
