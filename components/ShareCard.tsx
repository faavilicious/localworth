"use client";
import { useEffect, useState } from "react";
import type { Portfolio } from "@/lib/types";
import { money, pct } from "./format";

export default function ShareCard({ data }: { data: Portfolio }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);

  const q = `address=${encodeURIComponent(data.address)}&currency=${data.currency.code}`;
  const img = `/api/card?${q}`;
  const page = `${origin}/?${q}`;
  const { code, unit, name } = data.currency;
  const n = data.wallets?.length ?? 1;
  const text =
    (n > 1 ? `These ${n} Solana wallets are worth ` : "This Solana wallet is worth ") +
    money(data.total, code, unit) +
    (data.change24hPct == null ? "" : ` (${pct(data.change24hPct)} today)`) +
    `, counted in ${name || code.toUpperCase()} by LocalWorth. Data by Coingecko API.`;
  const x = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(page)}`;

  return (
    <div className="card share">
      <h2>Share it</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt={`Card showing ${text}`} width={1200} height={630} loading="lazy" />
      <div className="share-actions">
        <a className="button" href={x} target="_blank" rel="noreferrer">
          Post on X
        </a>
        <a className="button ghost" href={img} download={`localworth-${data.currency.code}.png`}>
          Download image
        </a>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            navigator.clipboard?.writeText(page).then(() => setCopied(true), () => {});
          }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
      <p className="muted small">
        {(data.wallets?.length ?? 1) > 1
          ? "The link shows these wallets' addresses, so share it only if you're happy for people to see them."
          : "The link shows this wallet's address, so share it only if you're happy for people to see it."}
      </p>
    </div>
  );
}
