import { NextResponse } from "next/server";
import { CoinGeckoError } from "./coingecko";

export function errorResponse(e: unknown) {
  if (e instanceof CoinGeckoError) {
    const msg =
      e.status === 401 || e.status === 403
        ? "CoinGecko didn't accept the API key. Check COINGECKO_API_KEY and COINGECKO_API_PLAN."
        : e.status === 429
          ? "Too many requests to CoinGecko right now. Try again in a minute."
          : e.message;
    return NextResponse.json({ error: msg }, { status: e.status === 429 ? 429 : 502 });
  }
  const msg = e instanceof Error ? e.message : "Something went wrong.";
  console.error(e);
  return NextResponse.json({ error: msg.startsWith("Solana RPC") ? "Couldn't read this wallet from Solana right now. Try again." : msg }, { status: 502 });
}
