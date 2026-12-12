import "server-only";
import { getConfig } from "./config";
import type { Holding } from "./types";
import { WSOL_MINT } from "./valuation";
import { mockRpc } from "./mock";

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const MAX_TOKENS = 200;

async function rpc(method: string, params: unknown[]): Promise<any> {
  const cfg = getConfig();
  if (cfg.mock) return mockRpc(method, params);
  const res = await fetch(cfg.solanaRpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC ${method} failed (${res.status})`);
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC ${method}: ${json.error.message}`);
  return json.result;
}

// Reads the wallet straight from the Solana blockchain: SOL balance plus every
// SPL and Token-2022 token it holds. Read-only; nothing is signed or sent.
export async function getHoldings(owner: string): Promise<Holding[]> {
  const [lamports, classic, t22] = await Promise.all([
    rpc("getBalance", [owner, { commitment: "confirmed" }]),
    rpc("getTokenAccountsByOwner", [owner, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed", commitment: "confirmed" }]),
    rpc("getTokenAccountsByOwner", [owner, { programId: TOKEN_2022_PROGRAM }, { encoding: "jsonParsed", commitment: "confirmed" }]),
  ]);

  const byMint = new Map<string, Holding>();
  const add = (mint: string, amount: number, decimals: number) => {
    const prev = byMint.get(mint);
    byMint.set(mint, { mint, decimals, amount: (prev?.amount ?? 0) + amount });
  };

  const sol = (lamports?.value ?? 0) / 1e9;
  if (sol > 0) add(WSOL_MINT, sol, 9); // native SOL is priced as wrapped SOL

  for (const acc of [...(classic?.value ?? []), ...(t22?.value ?? [])]) {
    const info = acc?.account?.data?.parsed?.info;
    const amt = Number(info?.tokenAmount?.uiAmountString ?? info?.tokenAmount?.uiAmount ?? 0);
    const decimals = Number(info?.tokenAmount?.decimals ?? 0);
    // Skip empty accounts and NFTs (0 decimals), which have no market price.
    if (!info?.mint || !(amt > 0) || decimals === 0) continue;
    add(info.mint, amt, decimals);
  }
  return [...byMint.values()].slice(0, MAX_TOKENS);
}

/** Holdings of several wallets added together, token by token. */
export async function getHoldingsMany(owners: string[]): Promise<Holding[]> {
  const lists = await Promise.all(owners.map(getHoldings));
  const byMint = new Map<string, Holding>();
  for (const h of lists.flat()) {
    const prev = byMint.get(h.mint);
    byMint.set(h.mint, { ...h, amount: (prev?.amount ?? 0) + h.amount });
  }
  return [...byMint.values()].slice(0, MAX_TOKENS);
}
