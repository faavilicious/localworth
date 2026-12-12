// GET /api/card?address=...&currency=ngn
// A 1200x630 picture of the wallet's value, for sharing on X and other apps.
import { NextRequest, NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { isSolanaAddress } from "@/lib/valuation";
import { BadInput, loadPortfolio } from "@/lib/portfolio";
import { cardFacts, type CardFacts } from "@/lib/card";

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; facts: CardFacts }>();

const LOGO = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c084fc"/><stop offset="1" stop-color="#7e22ce"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="#07060b"/><rect x="1.5" y="1.5" width="61" height="61" rx="13.5" fill="none" stroke="#2b2142" stroke-width="3"/><path d="M19 13 V45 H47" fill="none" stroke="url(#g)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 35 L34 28 L39 31 L46 21" fill="none" stroke="#e9d5ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="21" r="3.5" fill="#e9d5ff"/></svg>`,
)}`;

async function facts(address: string, currency: string) {
  const key = `${address}:${currency}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.facts;
  const f = cardFacts(await loadPortfolio(address, currency));
  cache.set(key, { at: Date.now(), facts: f });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return f;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const address = (sp.get("address") || "").trim();
  const currency = (sp.get("currency") || "usd").toLowerCase();
  if (!isSolanaAddress(address) || !/^[a-z]{3,4}$/.test(currency)) {
    return NextResponse.json({ error: "Give a Solana wallet address and a currency." }, { status: 400 });
  }
  let f: CardFacts;
  try {
    f = await facts(address, currency);
  } catch (e) {
    if (e instanceof BadInput) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "Couldn't make the card right now." }, { status: 502 });
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          color: "#f3effa",
          backgroundColor: "#07060b",
          backgroundImage: "radial-gradient(circle at 85% 0%, rgba(168,85,247,0.45), rgba(7,6,11,0) 55%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} width={64} height={64} alt="" />
            <div style={{ display: "flex", marginLeft: 18, fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>
              <span>Local</span>
              <span style={{ color: "#a855f7" }}>Worth</span>
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#a59dbb" }}>Solana wallet · {f.wallet}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#c9a7ff" }}>{f.label}</div>
          <div style={{ display: "flex", fontSize: 104, fontWeight: 700, letterSpacing: -3, marginTop: 6 }}>{f.total}</div>
          <div style={{ display: "flex", fontSize: 34, marginTop: 10, color: f.up ? "#4ade80" : "#f87171" }}>
            {f.up ? "▲ " : "▼ "}
            {f.change}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, color: "#a59dbb", marginBottom: 10 }}>Biggest holdings · {f.tokens}</div>
            <div style={{ display: "flex" }}>
              {f.top.map((t) => (
                <div
                  key={t.symbol}
                  style={{
                    display: "flex",
                    fontSize: 28,
                    padding: "8px 18px",
                    marginRight: 12,
                    borderRadius: 999,
                    border: "2px solid #2a2340",
                    backgroundColor: "#120f1a",
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{t.symbol}</span>
                  <span style={{ marginLeft: 10, color: "#c9a7ff" }}>{t.share}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 22, color: "#a59dbb" }}>
            <span>Data by Coingecko API</span>
            <span>Not financial advice</span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=600, s-maxage=600" },
    },
  );
}
