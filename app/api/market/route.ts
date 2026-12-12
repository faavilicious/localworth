import { NextRequest, NextResponse } from "next/server";
import { getFiatCurrencies, getMarketChart } from "@/lib/coingecko";
import { MARKET_COINS, parseDays, toSeries, type MarketSeries } from "@/lib/market";
import { errorResponse } from "@/lib/errors";

// GET /api/market?currency=ngn&days=7
// SOL, BTC, ETH, USDC and USDT over 1, 7 or 30 days, in the chosen currency.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const currency = (sp.get("currency") || "usd").toLowerCase();
  const days = parseDays(sp.get("days"));
  try {
    const fiat = (await getFiatCurrencies()).find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const coins: Record<string, MarketSeries> = {};
    await Promise.all(
      MARKET_COINS.map(async (c) => {
        try {
          coins[c.key] = toSeries(c, await getMarketChart(c.id, fiat.code, days), 1, false);
        } catch {
          // Some currencies have no history of their own: use US dollar history at today's rate.
          coins[c.key] = toSeries(c, await getMarketChart(c.id, "usd", days), fiat.perUsd, fiat.code !== "usd");
        }
      }),
    );
    return NextResponse.json({ currency: fiat.code, days, coins, at: Date.now() });
  } catch (e) {
    return errorResponse(e);
  }
}
