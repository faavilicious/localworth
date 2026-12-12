import { NextRequest, NextResponse } from "next/server";
import { parseWallets, walletsError } from "@/lib/wallets";
import { errorResponse } from "@/lib/errors";
import { BadInput, loadPortfolio } from "@/lib/portfolio";

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") || "").trim();
  const currency = (req.nextUrl.searchParams.get("currency") || "usd").trim().toLowerCase();
  const wallets = parseWallets(address);
  if (!wallets) return NextResponse.json({ error: walletsError(address) }, { status: 400 });
  try {
    return NextResponse.json(await loadPortfolio(wallets, currency));
  } catch (e) {
    if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
    return errorResponse(e);
  }
}
