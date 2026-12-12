import { test } from "node:test";
import assert from "node:assert/strict";
import { safeSymbol, summaryFacts, summaryText } from "./summary.ts";
import type { Portfolio, Row } from "./types";

const row = (symbol: string, value: number, change24hPct: number, extra: Partial<Row> = {}): Row => ({
  mint: symbol, name: symbol, symbol, image: null, amount: 1, price: value, value, change24hPct, change24h: 0, longTail: false, ...extra,
});

const base: Portfolio = {
  address: "x",
  wallets: ["x"],
  currency: { code: "usd", name: "US Dollar", unit: "$" },
  total: 1000,
  change24h: 20,
  change24hPct: 2.04,
  rows: [row("SOL", 800, 1.2), row("WIF", 150, -12.5), row("TINY", 50, 3, { risk: { level: "high", score: 4, reasons: [] } })],
  unpriced: [],
  hardToSell: [row("DEAD", 5000, 0)],
  dustCount: 0,
  riskyCount: 1,
  fetchedAt: "",
  sample: true,
};

test("summary says the total, the main holding, the mover, risks and left-out value", () => {
  const text = summaryText(summaryFacts(base, [{ t: 1, value: 900 }, { t: 2, value: 1100 }, { t: 3, value: 1000 }])).join(" ");
  assert.match(text, /worth \$1,000, up 2\.0% \(\$20\.00\) since yesterday/);
  assert.match(text, /80% of it is in SOL/);
  assert.match(text, /last 7 days it went up 11\.1%, moving between \$900\.00 and \$1,100/);
  assert.match(text, /biggest mover today is WIF, down 12\.5%/);
  assert.match(text, /1 small token looks risky/);
  assert.match(text, /1 token has a price but almost no buyers, so \$5,000 of/);
});

test("empty wallet gets one plain sentence", () => {
  assert.deepEqual(summaryText(summaryFacts({ ...base, rows: [], hardToSell: [], riskyCount: 0, total: 0 })), [
    "This wallet holds nothing we could put a price on right now.",
  ]);
});

test("token symbols from the chain are cleaned before use", () => {
  assert.equal(safeSymbol("GO TO evil.com/claim!!"), "GOTOevilcomc");
  assert.equal(safeSymbol("🙏"), "a token");
});

test("several wallets are described together", () => {
  const f = summaryFacts({ ...base, wallets: ["a", "b", "c"], address: "a,b,c" });
  assert.match(summaryText(f)[0], /^These 3 wallets together are worth/);
});
