import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHistory, buildPortfolio, fiatFromExchangeRates, isSolanaAddress, WSOL_MINT } from "./valuation.ts";

const rates = {
  rates: {
    btc: { name: "Bitcoin", unit: "BTC", value: 1, type: "crypto" },
    usd: { name: "US Dollar", unit: "$", value: 100000, type: "fiat" },
    ngn: { name: "Nigerian Naira", unit: "₦", value: 150000000, type: "fiat" },
    xau: { name: "Gold", unit: "XAU", value: 40, type: "commodity" },
  },
};

test("fiat rates are per US dollar and only fiat", () => {
  const f = fiatFromExchangeRates(rates);
  assert.deepEqual(f.map((x) => x.code).sort(), ["ngn", "usd"]);
  assert.equal(f.find((x) => x.code === "ngn")!.perUsd, 1500);
  assert.equal(f.find((x) => x.code === "usd")!.perUsd, 1);
});

test("portfolio converts to local currency and works out today's change", () => {
  const ngn = fiatFromExchangeRates(rates).find((x) => x.code === "ngn")!;
  const LT = "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R";
  const NOPRICE = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
  const p = buildPortfolio({
    address: "x",
    holdings: [
      { mint: WSOL_MINT, amount: 2, decimals: 9 },
      { mint: LT, amount: 1000, decimals: 6 },
      { mint: NOPRICE, amount: 5, decimals: 6 },
    ],
    prices: new Map([
      [WSOL_MINT, { usd: 100, change24hPct: 25, marketCapUsd: 5e10 }],
      [LT, { usd: 0.01, change24hPct: -50, marketCapUsd: 200000 }],
    ]),
    info: new Map([[LT, { mint: LT, name: "Tiny", symbol: "TINY", image: null, coingeckoId: null, topPool: null }]]),
    fiat: ngn,
  });
  assert.equal(p.total, 2 * 100 * 1500 + 1000 * 0.01 * 1500); // 300000 + 15000
  assert.equal(p.rows[0].symbol, "SOL");
  assert.equal(p.rows[0].longTail, false);
  assert.equal(p.rows[1].longTail, true);
  assert.equal(p.unpriced.length, 1);
  // SOL: 300000 now, was 240000 -> +60000. TINY: 15000 now, was 30000 -> -15000.
  assert.equal(Math.round(p.change24h), 45000);
  assert.equal(Math.round(p.change24hPct! * 100) / 100, Math.round((45000 / 270000) * 10000) / 100);
});

test("history carries prices forward and counts missing early days as 0", () => {
  const h = buildHistory(
    [
      { amount: 2, series: [[86400, 10], [86400 * 2, 11], [86400 * 3, 12]] },
      { amount: 1, series: [[86400 * 2, 5]] },
    ],
    2,
  );
  assert.deepEqual(h.map((x) => x.value), [40, 54, 58]);
});

test("address check", () => {
  assert.ok(isSolanaAddress("4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R"));
  assert.ok(!isSolanaAddress("0xabc"));
  assert.ok(!isSolanaAddress("hello world"));
});
