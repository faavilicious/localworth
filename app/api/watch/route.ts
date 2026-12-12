import { NextRequest, NextResponse } from "next/server";
import { getFiatCurrencies, getOnchainPrices, getTokenInfo } from "@/lib/coingecko";
import { isSolanaAddress } from "@/lib/valuation";
import { MAX_WATCH } from "@/lib/watchlist";
import { errorResponse } from "@/lib/errors";

// GET /api/watch?currency=ngn&mints=MINT,MINT
// Price and 24h change for each watched token, in the chosen currency.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const currency = (sp.get("currency") || "usd").toLowerCase();
  const mints = [...new Set((sp.get("mints") || "").split(",").filter(isSolanaAddress))].slice(0, MAX_WATCH);
  if (!mints.length) return NextResponse.json({ tokens: [] });
  try {
    const fiat = (await getFiatCurrencies()).find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const [prices, info] = await Promise.all([getOnchainPrices(mints), getTokenInfo(mints)]);
    const tokens = mints.map((m) => {
      const p = prices.get(m);
      const i = info.get(m);
      return {
        mint: m,
        symbol: i?.symbol ?? null,
        name: i?.name ?? null,
        image: i?.image ?? null,
        longTail: !i?.coingeckoId,
        price: p?.usd == null ? null : p.usd * fiat.perUsd,
        change24hPct: p?.change24hPct ?? null,
      };
    });
    return NextResponse.json({ currency: fiat.code, tokens, at: Date.now() });
  } catch (e) {
    return errorResponse(e);
  }
}
