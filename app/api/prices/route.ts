import { NextRequest, NextResponse } from "next/server";
import { getFiatCurrencies, getOnchainPrices } from "@/lib/coingecko";
import { isSolanaAddress } from "@/lib/valuation";
import { MAX_ALERTS } from "@/lib/alerts";
import { errorResponse } from "@/lib/errors";

// GET /api/prices?currency=ngn&mints=MINT,MINT
// Current price per token in the chosen currency, for price alerts.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const currency = (sp.get("currency") || "usd").toLowerCase();
  const mints = [...new Set((sp.get("mints") || "").split(",").filter(isSolanaAddress))].slice(0, MAX_ALERTS);
  if (!mints.length) return NextResponse.json({ error: "No tokens given." }, { status: 400 });
  try {
    const fiat = (await getFiatCurrencies()).find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const usd = await getOnchainPrices(mints);
    const prices: Record<string, number | null> = {};
    for (const m of mints) {
      const p = usd.get(m)?.usd;
      prices[m] = p === null || p === undefined ? null : p * fiat.perUsd;
    }
    return NextResponse.json({ currency: fiat.code, prices, at: Date.now() });
  } catch (e) {
    return errorResponse(e);
  }
}
