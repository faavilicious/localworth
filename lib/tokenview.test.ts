import { test } from "node:test";
import assert from "node:assert/strict";
import { closesFromOhlcv, ohlcvPlan, riskToLocal, toLocal } from "./tokenview.ts";

test("ohlcvPlan gives enough points for each range", () => {
  const span = (d: 1 | 7 | 30) => {
    const p = ohlcvPlan(d);
    const unit = p.timeframe === "minute" ? 60 : p.timeframe === "hour" ? 3600 : 86400;
    return (p.limit * p.aggregate * unit) / 86400;
  };
  assert.equal(span(1), 1);
  assert.equal(span(7), 7);
  assert.equal(span(30), 30);
});

test("closesFromOhlcv sorts oldest first, uses close, skips bad rows", () => {
  const out = closesFromOhlcv([
    [200, 1, 1, 1, 2.5, 9],
    [100, 1, 1, 1, 2, 9],
    [150, 1, 1, 1, 0, 9],
    ["x", 1, 1, 1, 3, 9],
  ]);
  assert.deepEqual(out, [
    [100000, 2],
    [200000, 2.5],
  ]);
  assert.deepEqual(closesFromOhlcv(null), []);
});

test("toLocal and riskToLocal convert only money values", () => {
  assert.equal(toLocal(2, 1500), 3000);
  assert.equal(toLocal(null, 1500), null);
  const r = riskToLocal(
    { level: "high", score: 3, reasons: [{ kind: "thin", value: 100, money: true }, { kind: "concentrated", value: 80 }] },
    10,
  );
  assert.deepEqual(r?.reasons, [{ kind: "thin", value: 1000, money: true }, { kind: "concentrated", value: 80 }]);
  assert.equal(riskToLocal(null, 10), null);
});
