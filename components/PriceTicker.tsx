"use client";
import { useEffect, useState } from "react";
import { money, pct } from "./format";

// Well-known Solana tokens plus a few smaller community tokens, shown in the strip at the top.
// Prices come from CoinGecko's on-chain data, in the visitor's chosen currency.
export const TICKER_MINTS = [
  "So11111111111111111111111111111111111111112", // SOL
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // Bonk
  "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", // WIF
  "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", // POPCAT
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
  "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", // PYTH
  "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", // JTO
  "MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5", // MEW
  "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", // ORCA
];

type Tick = { mint: string; symbol: string | null; image: string | null; price: number | null; change24hPct: number | null; longTail: boolean };

export default function PriceTicker({ cur }: { cur: { code: string; unit: string } }) {
  const [ticks, setTicks] = useState<Tick[]>([]);

  useEffect(() => {
    if (!cur.code) return;
    let stop = false;
    const get = async () => {
      try {
        const r = await fetch(`/api/watch?currency=${cur.code}&mints=${TICKER_MINTS.join(",")}`);
        const j = await r.json();
        if (r.ok && !stop) setTicks((j.tokens ?? []).filter((t: Tick) => t.price != null && t.symbol));
      } catch {}
    };
    get();
    const id = setInterval(get, 60_000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [cur.code]);

  const items = (copy: number) =>
    ticks.map((t) => (
      <span className="tick" key={`${copy}-${t.mint}`} aria-hidden={copy > 0 || undefined}>
        {t.image ? <img src={t.image} alt="" width={16} height={16} /> : null}
        <strong>{t.symbol}</strong>
        <span>{money(t.price, cur.code, cur.unit, { small: true })}</span>
        <span className={(t.change24hPct ?? 0) >= 0 ? "up" : "down"}>
          {(t.change24hPct ?? 0) >= 0 ? "▲" : "▼"} {pct(t.change24hPct)}
        </span>
      </span>
    ));

  return (
    <div className="ticker" role="region" aria-label={`Live Solana token prices in ${cur.code.toUpperCase()}`}>
      <a className="ticker-label" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
        <span className="live-dot" aria-hidden="true" />
        Data by Coingecko API
      </a>
      <div className="ticker-window">
        {ticks.length === 0 ? (
          <span className="tick muted">Loading live prices…</span>
        ) : (
          <div className="ticker-track" style={{ animationDuration: `${Math.max(20, ticks.length * 5)}s` }}>
            {items(0)}
            {items(1)}
          </div>
        )}
      </div>
    </div>
  );
}
