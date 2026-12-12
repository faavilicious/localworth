import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAlerts, parseAlerts, parseTarget, pendingByCurrency, reached, type PriceAlert } from "./alerts.ts";

const SOL = "So11111111111111111111111111111111111111112";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const base = (o: Partial<PriceAlert>): PriceAlert => ({
  id: "a", mint: SOL, symbol: "SOL", currency: "ngn", dir: "above", target: 100, createdAt: 1, ...o,
});

test("reached checks the right side", () => {
  assert.equal(reached({ dir: "above", target: 100 }, 100), true);
  assert.equal(reached({ dir: "above", target: 100 }, 99.9), false);
  assert.equal(reached({ dir: "below", target: 100 }, 80), true);
  assert.equal(reached({ dir: "below", target: 100 }, null), false);
});

test("parseTarget accepts plain and grouped numbers only", () => {
  assert.equal(parseTarget("80,000"), 80000);
  assert.equal(parseTarget(" 0.0002 "), 0.0002);
  assert.equal(parseTarget("abc"), null);
  assert.equal(parseTarget("-5"), null);
  assert.equal(parseTarget("0"), null);
});

test("parseAlerts drops broken entries and cleans symbols", () => {
  const raw = JSON.stringify([
    base({ symbol: "S<b>OL.com" }),
    { ...base({}), mint: "not-a-mint" },
    { ...base({}), target: -1 },
    "junk",
  ]);
  const out = parseAlerts(raw);
  assert.equal(out.length, 1);
  assert.equal(out[0].symbol, "SbOLcom");
  assert.deepEqual(parseAlerts("{"), []);
});

test("checkAlerts fires once and groups pending by currency", () => {
  const list = [base({ id: "1" }), base({ id: "2", mint: BONK, dir: "below", target: 0.002, currency: "usd" })];
  assert.deepEqual([...pendingByCurrency(list)], [["ngn", [SOL]], ["usd", [BONK]]]);
  const r = checkAlerts(list, { ngn: { [SOL]: 120 }, usd: { [BONK]: 0.003 } }, 50);
  assert.deepEqual(r.fired.map((a) => a.id), ["1"]);
  assert.equal(r.alerts[0].firedAt, 50);
  const again = checkAlerts(r.alerts, { ngn: { [SOL]: 130 } }, 60);
  assert.equal(again.fired.length, 0);
  assert.equal(pendingByCurrency(again.alerts).has("ngn"), false);
});
