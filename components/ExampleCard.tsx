"use client";
import { useEffect, useState } from "react";
import { money, pct } from "./format";

// A made-up wallet, valued at today's real prices, so visitors see what a result looks like.
const HOLDINGS = [
  {
    mint: "So11111111111111111111111111111111111111112",
    symbol: "SOL",
    amount: 12.5,
  },
  {
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    symbol: "JUP",
    amount: 1800,
  },
  {
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    symbol: "Bonk",
    amount: 40_000_000,
  },
  {
    mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
    symbol: "POPCAT",
    amount: 2500,
  },
];
// The 4th slice uses a CSS variable: pale lilac on dark, a deeper violet on white so it stays visible.
const COLORS = ["#a855f7", "#c084fc", "#7e22ce", "var(--slice4)"];

type Price = {
  mint: string;
  price: number | null;
  change24hPct: number | null;
  longTail: boolean;
};

export default function ExampleCard({
  cur,
}: {
  cur: { code: string; unit: string; name?: string };
}) {
  const [prices, setPrices] = useState<Price[] | null>(null);

  useEffect(() => {
    if (!cur.code) return;
    let stop = false;
    fetch(
      `/api/watch?currency=${cur.code}&mints=${HOLDINGS.map((h) => h.mint).join(",")}`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => !stop && setPrices(j?.tokens ?? []))
      .catch(() => !stop && setPrices([]));
    return () => {
      stop = true;
    };
  }, [cur.code]);

  const rows = HOLDINGS.map((h, i) => {
    const p = prices?.find((x) => x.mint === h.mint);
    const value = p?.price != null ? p.price * h.amount : null;
    const before =
      value != null && p?.change24hPct != null
        ? value / (1 + p.change24hPct / 100)
        : value;
    return { ...h, value, before, longTail: !!p?.longTail };
  })
    .filter((r) => r.value != null)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .map((r, i) => ({ ...r, color: COLORS[i] }));
  const total = rows.reduce((s, r) => s + (r.value ?? 0), 0);
  const before = rows.reduce((s, r) => s + (r.before ?? 0), 0);
  const change = before > 0 ? (total / before - 1) * 100 : null;
  const up = (change ?? 0) >= 0;

  // Donut ring: one arc per token, sized by its share of the total.
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="example-card" aria-label="Example wallet">
      <div className="example-head">
        <span className="example-tag">Example wallet</span>
        <span className="muted small">at today&apos;s prices</span>
      </div>
      {!prices ? (
        <p className="muted example-loading">Loading live prices…</p>
      ) : rows.length === 0 ? (
        <p className="muted example-loading">
          Live prices are not available right now.
        </p>
      ) : (
        <>
          <p className="example-total">{money(total, cur.code, cur.unit)}</p>
          <p className={up ? "change up" : "change down"}>
            {up ? "▲" : "▼"} {pct(change)} today
          </p>
          <div className="example-body">
            <svg
              viewBox="0 0 128 128"
              width="128"
              height="128"
              className="ring"
              aria-hidden="true"
            >
              <circle
                cx="64"
                cy="64"
                r={R}
                fill="none"
                stroke="var(--line)"
                strokeWidth="14"
              />
              {rows.map((r) => {
                const len = ((r.value ?? 0) / total) * C;
                const el = (
                  <circle
                    key={r.mint}
                    cx="64"
                    cy="64"
                    r={R}
                    fill="none"
                    style={{ stroke: r.color }}
                    strokeWidth="14"
                    strokeDasharray={`${Math.max(0, len - 2)} ${C}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 64 64)"
                  />
                );
                offset += len;
                return el;
              })}
            </svg>
            <ul className="example-legend">
              {rows.map((r) => (
                <li key={r.mint}>
                  <span className="swatch" style={{ background: r.color }} />
                  <strong>{r.symbol}</strong>
                  {r.longTail && <span className="badge">long tail</span>}
                  <span className="muted">
                    {Math.round(((r.value ?? 0) / total) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <p className="credit">
        Made-up amounts, real prices. Data by Coingecko API
      </p>
    </div>
  );
}
