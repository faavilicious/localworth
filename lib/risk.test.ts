import { test } from "node:test";
import assert from "node:assert/strict";
import { assessRisk, authorityFlag } from "./risk.ts";

const now = 1_800_000_000;

test("a healthy small token gets no warning", () => {
  const r = assessRisk({
    reserveUsd: 500_000,
    volume24hUsd: 80_000,
    pool: { createdAt: now - 200 * 86400, priceChange24hPct: 4, buys24h: 300, sells24h: 280 },
    security: { gtScore: 75, top10Pct: 25, holders: 9000, mintAuthority: false, freezeAuthority: false, honeypot: false },
    nowSec: now,
  });
  assert.equal(r, null);
});

test("new, crashing, concentrated token is high risk", () => {
  const r = assessRisk({
    reserveUsd: 4_000,
    volume24hUsd: 9_000,
    pool: { createdAt: now - 5 * 3600, priceChange24hPct: -60, buys24h: 10, sells24h: 90 },
    security: { gtScore: 12, top10Pct: 85, holders: 40, mintAuthority: true, freezeAuthority: false, honeypot: null },
    nowSec: now,
  })!;
  assert.equal(r.level, "high");
  const kinds = r.reasons.map((x) => x.kind);
  for (const k of ["thin", "new", "crash", "sellers", "concentrated", "fewHolders", "mint", "lowScore"]) assert.ok(kinds.includes(k as any), k);
  assert.ok(!kinds.includes("quiet"));
});

test("low trading alone gets no badge", () => {
  assert.equal(assessRisk({ reserveUsd: 50_000, volume24hUsd: 100, nowSec: now }), null);
});

test("one mild sign is only a caution", () => {
  const r = assessRisk({ reserveUsd: 3_000, volume24hUsd: 100, nowSec: now })!;
  assert.equal(r.level, "caution");
  assert.deepEqual(r.reasons.map((x) => x.kind).sort(), ["quiet", "thin"]);
});

test("freeze authority alone is high risk and listed first", () => {
  const r = assessRisk({
    reserveUsd: 2_000,
    security: { gtScore: null, top10Pct: null, holders: null, mintAuthority: null, freezeAuthority: true, honeypot: null },
    nowSec: now,
  })!;
  assert.equal(r.level, "high");
  assert.equal(r.reasons[0].kind, "freeze");
});

test("authority flags read the API's yes/no strings", () => {
  assert.equal(authorityFlag("no"), false);
  assert.equal(authorityFlag("yes"), true);
  assert.equal(authorityFlag("9xQe...address"), true);
  assert.equal(authorityFlag(null), null);
  assert.equal(authorityFlag("unknown"), null);
});
