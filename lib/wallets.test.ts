import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWallets, walletLabel, walletsError, MAX_WALLETS } from "./wallets.ts";

const A = "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";
const B = "So11111111111111111111111111111111111111112";

test("one wallet", () => {
  assert.deepEqual(parseWallets(`  ${A} `), [A]);
});

test("several wallets, commas or spaces, duplicates dropped", () => {
  assert.deepEqual(parseWallets(`${A}, ${B}`), [A, B]);
  assert.deepEqual(parseWallets(`${A}\n${B} ${A}`), [A, B]);
});

test("rejects bad parts, empty input and too many wallets", () => {
  assert.equal(parseWallets(`${A}, hello`), null);
  assert.equal(parseWallets(" , "), null);
  const many = Array.from({ length: MAX_WALLETS + 1 }, (_, i) => B.slice(0, -1) + String(i + 1));
  assert.equal(parseWallets(many.slice(0, MAX_WALLETS).join(","))?.length, MAX_WALLETS);
  assert.equal(parseWallets(many.join(",")), null);
  assert.match(walletsError(many.join(",")), /up to 5/);
  assert.match(walletsError(`${A}, nope`), /One of those/);
});

test("labels", () => {
  assert.equal(walletLabel([A]), "86xC…2MMY");
  assert.equal(walletLabel([A, B]), "2 wallets");
});
