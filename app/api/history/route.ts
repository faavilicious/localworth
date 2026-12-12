import { NextRequest, NextResponse } from "next/server";
import { getDailyCloses, getFiatCurrencies } from "@/lib/coingecko";
import { buildHistory, isSolanaAddress } from "@/lib/valuation";
import { errorResponse } from "@/lib/errors";

const MAX_TOKENS = 8;

// GET /api/history?currency=ngn&days=7&tokens=MINT:AMOUNT[:POOL],MINT:AMOUNT...
// Wallet value per day for the biggest holdings, using today's balances.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const currency = (sp.get("currency") || "usd").toLowerCase();
  const days = Math.min(Math.max(Number(sp.get("days")) || 7, 2), 30);
  const tokens = (sp.get("tokens") || "")
    .split(",")
    .filter(Boolean)
    .slice(0, MAX_TOKENS)
    .map((s) => {
      const [mint, amount, pool] = s.split(":");
      return { mint, amount: Number(amount), pool: pool && isSolanaAddress(pool) ? pool : null };
    })
    .filter((t) => isSolanaAddress(t.mint) && isFinite(t.amount) && t.amount > 0);
  if (!tokens.length) return NextResponse.json({ error: "No tokens to chart." }, { status: 400 });
  try {
    const fiat = (await getFiatCurrencies()).find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const series = await Promise.all(
      tokens.map(async (t) => ({ amount: t.amount, series: await getDailyCloses(t.mint, days, t.pool).catch(() => []) })),
    );
    const points = buildHistory(series, fiat.perUsd).slice(-days);
    return NextResponse.json({ currency: fiat.code, points, tokensCharted: series.filter((s) => s.series.length).length });
  } catch (e) {
    return errorResponse(e);
  }
}
