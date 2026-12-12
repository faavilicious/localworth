import { test } from "node:test";
import assert from "node:assert/strict";
import { downsample, parseDays, toSeries } from "./market.ts";

test("parseDays only allows 1, 7 or 30", () => {
  assert.equal(parseDays("1"), 1);
  assert.equal(parseDays("30"), 30);
  assert.equal(parseDays("90"), 7);
  assert.equal(parseDays(null), 7);
});

test("downsample keeps the first and last points", () => {
  const xs = Array.from({ length: 1000 }, (_, i) => i);
  const d = downsample(xs, 100);
  assert.equal(d.length, 100);
  assert.equal(d[0], 0);
  assert.equal(d[99], 999);
  assert.deepEqual(downsample([1, 2, 3], 10), [1, 2, 3]);
});

test("toSeries converts, sorts and measures the change", () => {
  const s = toSeries({ symbol: "SOL", name: "Solana" }, [[2000, 110], [1000, 100], [3000, 0], [4000, 120]], 2, false);
  assert.deepEqual(s.points.map((p) => p.v), [200, 220, 240]);
  assert.equal(s.price, 240);
  assert.equal(s.high, 240);
  assert.equal(s.low, 200);
  assert.ok(Math.abs((s.changePct ?? 0) - 20) < 1e-9);
});

test("toSeries copes with no data", () => {
  const s = toSeries({ symbol: "BTC", name: "Bitcoin" }, [], 1, true);
  assert.equal(s.price, null);
  assert.equal(s.approx, true);
});
