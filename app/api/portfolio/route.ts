import { NextRequest, NextResponse } from "next/server";
import { getFiatCurrencies, getOnchainPrices, getTokenInfo } from "@/lib/coingecko";
import { getHoldings } from "@/lib/solana";
import { buildPortfolio, isSolanaAddress } from "@/lib/valuation";
import { errorResponse } from "@/lib/errors";
import { getConfig } from "@/lib/config";

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") || "").trim();
  const currency = (req.nextUrl.searchParams.get("currency") || "usd").trim().toLowerCase();
  if (!isSolanaAddress(address)) {
    return NextResponse.json({ error: "That doesn't look like a Solana wallet address." }, { status: 400 });
  }
  try {
    const [holdings, fiats] = await Promise.all([getHoldings(address), getFiatCurrencies()]);
    const fiat = fiats.find((f) => f.code === currency);
    if (!fiat) return NextResponse.json({ error: `Currency "${currency}" isn't supported.` }, { status: 400 });
    const mints = holdings.map((h) => h.mint);
    const [prices, info] = mints.length
      ? await Promise.all([getOnchainPrices(mints), getTokenInfo(mints)])
      : [new Map(), new Map()];
    const portfolio = buildPortfolio({ address, holdings, prices, info, fiat, sample: getConfig().mock });
    // Send the top pool along so the chart can fall back to pool prices if needed.
    const pools = Object.fromEntries([...info.values()].filter((i) => i.topPool).map((i) => [i.mint, i.topPool]));
    return NextResponse.json({ ...portfolio, pools });
  } catch (e) {
    return errorResponse(e);
  }
}
