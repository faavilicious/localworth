import { NextRequest, NextResponse } from "next/server";
import { getFiatCurrencies, getMarketChart, getOnchainPrices, getTokenCloses, getTokenInfo, getTokenSecurity } from "@/lib/coingecko";
import { isMajor, isSolanaAddress, LONG_TAIL_MCAP_USD } from "@/lib/valuation";
import { assessRisk } from "@/lib/risk";
import { parseDays, toSeries, type MarketSeries } from "@/lib/market";
import { ohlcvPlan, riskToLocal, toLocal, type TokenView } from "@/lib/tokenview";
import { errorResponse } from "@/lib/errors";

// GET /api/token?mint=ADDRESS&currency=ngn&days=7
// One Solana token, big or tiny: price, chart, liquidity, volume and the risk check, in the chosen currency.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mint = (sp.get("mint") || "").trim();
  const currency = (sp.get("currency") || "usd").toLowerCase();
  const days = parseDays(sp.get("days"));
  if (!isSolanaAddress(mint)) return NextResponse.json({ error: "That doesn't look like a Solana token address." }, { status: 400 });
  try {
    const fiat = (await getFiatCurrencies()).find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const [info, prices] = await Promise.all([getTokenInfo([mint]), getOnchainPrices([mint])]);
    const i = info.get(mint);
    const p = prices.get(mint);
    if (!i && p?.usd == null)
      return NextResponse.json({ error: "CoinGecko has no trading data for that token yet." }, { status: 404 });

    const listed = !!i?.coingeckoId;
    const mcap = p?.marketCapUsd ?? null;
    const longTail = !isMajor(mint) && (!listed || (mcap !== null && mcap < LONG_TAIL_MCAP_USD));
    const coin = { symbol: i?.symbol || "?", name: i?.name || i?.symbol || "Unknown token" };

    const chart = async (): Promise<{ series: MarketSeries; source: "coin" | "pools" }> => {
      if (listed) {
        try {
          return { series: toSeries(coin, await getMarketChart(i!.coingeckoId!, fiat.code, days), 1, false), source: "coin" };
        } catch {
          try {
            const usd = await getMarketChart(i!.coingeckoId!, "usd", days);
            return { series: toSeries(coin, usd, fiat.perUsd, fiat.code !== "usd"), source: "coin" };
          } catch {
            // Fall through to on-chain trades.
          }
        }
      }
      const closes = await getTokenCloses(mint, ohlcvPlan(days), i?.topPool ?? null).catch(() => []);
      return { series: toSeries(coin, closes, fiat.perUsd, fiat.code !== "usd"), source: "pools" };
    };

    const [{ series, source }, security] = await Promise.all([
      chart(),
      longTail ? getTokenSecurity([mint]) : Promise.resolve(new Map()),
    ]);
    const risk = longTail
      ? assessRisk({
          reserveUsd: p?.reserveUsd,
          volume24hUsd: p?.volume24hUsd,
          pool: i?.pool,
          security: security.get(mint),
          nowSec: Math.floor(Date.now() / 1000),
        })
      : null;

    const view: TokenView = {
      mint,
      ...coin,
      image: i?.image ?? null,
      listed,
      longTail,
      price: toLocal(p?.usd, fiat.perUsd) ?? series.price,
      change24hPct: p?.change24hPct ?? null,
      liquidity: toLocal(p?.reserveUsd, fiat.perUsd),
      volume24h: toLocal(p?.volume24hUsd, fiat.perUsd),
      marketCap: toLocal(mcap, fiat.perUsd),
      risk: riskToLocal(risk, fiat.perUsd),
      series,
      source,
    };
    return NextResponse.json({ currency: fiat.code, days, token: view, at: Date.now() });
  } catch (e) {
    return errorResponse(e);
  }
}
