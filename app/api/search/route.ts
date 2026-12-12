import { NextRequest, NextResponse } from "next/server";
import { getTokenInfo, searchSolanaTokens } from "@/lib/coingecko";
import { isSolanaAddress } from "@/lib/valuation";
import { errorResponse } from "@/lib/errors";

// GET /api/search?q=bonk  (or a pasted token address)
// Finds Solana tokens to add to the watchlist.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ tokens: [] });
  try {
    if (isSolanaAddress(q)) {
      const info = (await getTokenInfo([q])).get(q);
      const tokens = info
        ? [{ mint: q, symbol: info.symbol || "?", name: info.name || info.symbol || "Unknown token", image: info.image, liquidityUsd: null }]
        : [];
      return NextResponse.json({ tokens });
    }
    return NextResponse.json({ tokens: await searchSolanaTokens(q) });
  } catch (e) {
    return errorResponse(e);
  }
}
