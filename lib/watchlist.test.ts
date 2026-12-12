import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_WATCH, addToWatchlist, parseWatchlist, removeFromWatchlist, tokensFromPoolSearch } from "./watchlist.ts";

const A = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const B = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const SOL = "So11111111111111111111111111111111111111112";

test("watchlist is read safely from storage", () => {
  assert.deepEqual(parseWatchlist(null), []);
  assert.deepEqual(parseWatchlist("not json"), []);
  assert.deepEqual(parseWatchlist('{"a":1}'), []);
  const raw = JSON.stringify([
    { mint: A, symbol: "Bonk", name: "Bonk" },
    { mint: A, symbol: "Bonk", name: "Bonk" },
    { mint: "bad", symbol: "X", name: "X" },
    { mint: B, symbol: "JUP", name: "Jupiter" },
  ]);
  assert.deepEqual(parseWatchlist(raw).map((x) => x.mint), [A, B]);
});

test("adding skips duplicates and stops at the limit", () => {
  let list = addToWatchlist([], { mint: A, symbol: "Bonk", name: "Bonk" });
  list = addToWatchlist(list, { mint: A, symbol: "Bonk", name: "Bonk" });
  assert.equal(list.length, 1);
  const full = Array.from({ length: MAX_WATCH }, (_, i) => ({ mint: A.slice(0, -2) + String(10 + i), symbol: "T", name: "T" }));
  assert.equal(addToWatchlist(full, { mint: B, symbol: "JUP", name: "Jupiter" }).length, MAX_WATCH);
  assert.deepEqual(removeFromWatchlist(list, A), []);
});

test("pool search becomes a short token list, deepest pool first", () => {
  const json = {
    data: [
      { attributes: { reserve_in_usd: "1000" }, relationships: { base_token: { data: { id: "solana_" + A } }, quote_token: { data: { id: "solana_" + SOL } } } },
      { attributes: { reserve_in_usd: "9000000" }, relationships: { base_token: { data: { id: "solana_" + A } }, quote_token: { data: { id: "solana_" + SOL } } } },
      { attributes: { reserve_in_usd: "50" }, relationships: { base_token: { data: { id: "solana_" + B } }, quote_token: { data: { id: "solana_" + SOL } } } },
    ],
    included: [
      { id: "solana_" + A, type: "token", attributes: { address: A, name: "Bonk", symbol: "Bonk", image_url: "missing.png" } },
      { id: "solana_" + B, type: "token", attributes: { address: B, name: "Bonk Jr", symbol: "BJR", image_url: "https://x/y.png" } },
      { id: "solana_" + SOL, type: "token", attributes: { address: SOL, name: "Wrapped SOL", symbol: "SOL" } },
    ],
  };
  const found = tokensFromPoolSearch(json, "bonk");
  assert.deepEqual(found.map((t) => t.symbol), ["Bonk", "BJR"]); // SOL is only the other side and doesn't match
  assert.equal(found[0].liquidityUsd, 9000000);
  assert.equal(found[0].image, null);
  assert.equal(tokensFromPoolSearch(json, "sol").some((t) => t.mint === SOL), true);
  assert.deepEqual(tokensFromPoolSearch({}, "x"), []);
});

test("a smaller token with the same symbol is marked as a possible copy", () => {
  const pool = (mint: string, usd: string) => ({
    attributes: { reserve_in_usd: usd },
    relationships: { base_token: { data: { id: "solana_" + mint } }, quote_token: { data: { id: "solana_" + SOL } } },
  });
  const tok = (mint: string) => ({ id: "solana_" + mint, type: "token", attributes: { address: mint, name: "Cat", symbol: "CAT" } });
  const found = tokensFromPoolSearch({ data: [pool(B, "100"), pool(A, "5000000")], included: [tok(A), tok(B)] }, "cat");
  assert.equal(found[0].mint, A);
  assert.equal(found[0].lookalike, undefined);
  assert.equal(found[1].lookalike, true);
});

test("a token listed on CoinGecko beats a copy with a bigger pool", () => {
  const pool = (mint: string, usd: string) => ({
    attributes: { reserve_in_usd: usd },
    relationships: { base_token: { data: { id: "solana_" + mint } }, quote_token: { data: { id: "solana_" + SOL } } },
  });
  const found = tokensFromPoolSearch(
    {
      data: [pool(A, "200000000"), pool(B, "2000000")],
      included: [
        { id: "solana_" + A, type: "token", attributes: { address: A, name: "Cat", symbol: "CAT" } },
        { id: "solana_" + B, type: "token", attributes: { address: B, name: "Cat", symbol: "CAT", coingecko_coin_id: "cat" } },
      ],
    },
    "cat",
  );
  assert.equal(found[0].mint, B);
  assert.equal(found[0].lookalike, undefined);
  assert.equal(found[1].mint, A);
  assert.equal(found[1].lookalike, true);
});
