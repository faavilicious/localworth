import { test } from "node:test";
import assert from "node:assert/strict";
import { cardFacts, shortAddress } from "./card.ts";

const row = (symbol: string, value: number) => ({
  mint: symbol, name: symbol, symbol, image: null, amount: 1, price: value, value,
  change24hPct: 0, change24h: 0, longTail: false,
});

test("card facts read well and clean symbols", () => {
  const f = cardFacts({
    address: "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
    wallets: ["86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY"],
    currency: { code: "usd", name: "US Dollar", unit: "$" },
    total: 1000, change24h: -25, change24hPct: -2.44,
    rows: [row("SOL", 970), row("evil.com", 25), row("TINY", 5)],
    unpriced: [], hardToSell: [], dustCount: 0, riskyCount: 0, fetchedAt: "", sample: false,
  });
  assert.equal(f.wallet, "86xC…2MMY");
  assert.equal(f.up, false);
  assert.match(f.change, /^-2\.44% \(-\$25\.00\) in 24 hours$/);
  assert.deepEqual(f.top, [{ symbol: "SOL", share: "97%" }, { symbol: "evilcom", share: "3%" }, { symbol: "TINY", share: "<1%" }]);
  assert.equal(f.tokens, "3 tokens priced");
  assert.equal(shortAddress("abc"), "abc");
});
