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

test("hard-to-sell and dust tokens stay out of the total", () => {
  const usd = { code: "usd", name: "US Dollar", unit: "$", perUsd: 1 };
  const A = "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R"; // fine
  const B = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"; // holding bigger than half the pool
  const C = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"; // nobody traded for 60 days
  const D = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"; // dust
  const now = 2_000_000_000;
  const p = buildPortfolio({
    address: "x",
    holdings: [A, B, C, D].map((mint) => ({ mint, amount: 100, decimals: 6 })),
    prices: new Map([
      [A, { usd: 1, change24hPct: 0, marketCapUsd: 1e9, reserveUsd: 1e6, lastTrade: now - 60 }],
      [B, { usd: 100, change24hPct: 0, marketCapUsd: 1e6, reserveUsd: 5000, lastTrade: now - 60 }],
      [C, { usd: 1, change24hPct: 0, marketCapUsd: 1e6, reserveUsd: 1e6, lastTrade: now - 60 * 86400 }],
      [D, { usd: 0.00000001, change24hPct: 0, marketCapUsd: 1e6, reserveUsd: 1e6, lastTrade: now }],
    ]),
    info: new Map(),
    fiat: usd,
    nowSec: now,
  });
  assert.equal(p.total, 100);
  assert.deepEqual(p.rows.map((r) => r.mint), [A]);
  assert.deepEqual(p.hardToSell.map((r) => r.mint).sort(), [B, C].sort());
  assert.equal(p.dustCount, 1);
});

test("risk warnings: honeypot leaves the total, money shown in the chosen currency", () => {
  const ngn = { code: "ngn", name: "Nigerian Naira", unit: "₦", perUsd: 1500 };
  const A = "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R"; // small token with a thin pool
  const H = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"; // flagged honeypot
  const now = 2_000_000_000;
  const p = buildPortfolio({
    address: "x",
    holdings: [A, H].map((mint) => ({ mint, amount: 100, decimals: 6 })),
    prices: new Map([
      [A, { usd: 1, change24hPct: 0, marketCapUsd: 1e6, reserveUsd: 4_000, volume24hUsd: 20_000, lastTrade: now - 60 }],
      [H, { usd: 1, change24hPct: 0, marketCapUsd: 1e6, reserveUsd: 1e6, volume24hUsd: 20_000, lastTrade: now - 60 }],
    ]),
    info: new Map(),
    fiat: ngn,
    security: new Map([[H, { gtScore: 50, top10Pct: 10, holders: 5000, mintAuthority: false, freezeAuthority: false, honeypot: true }]]),
    nowSec: now,
  });
  assert.deepEqual(p.rows.map((r) => r.mint), [A]);
  assert.equal(p.rows[0].risk?.level, "caution");
  assert.equal(p.rows[0].risk?.reasons[0].value, 4_000 * 1500);
  assert.deepEqual(p.hardToSell.map((r) => r.mint), [H]);
  assert.equal(p.hardToSell[0].risk?.level, "high");
});
