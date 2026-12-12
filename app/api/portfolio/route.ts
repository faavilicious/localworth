import { NextRequest, NextResponse } from "next/server";
import { isSolanaAddress } from "@/lib/valuation";
import { errorResponse } from "@/lib/errors";
import { BadInput, loadPortfolio } from "@/lib/portfolio";

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") || "").trim();
  const currency = (req.nextUrl.searchParams.get("currency") || "usd").trim().toLowerCase();
  if (!isSolanaAddress(address)) {
    return NextResponse.json({ error: "That doesn't look like a Solana wallet address." }, { status: 400 });
  }
  try {
    return NextResponse.json(await loadPortfolio(address, currency));
  } catch (e) {
    if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
    return errorResponse(e);
  }
}
