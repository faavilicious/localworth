"use client";
import { useEffect, useState } from "react";
import MarketChart from "./MarketChart";
import TokenLookup from "./TokenLookup";
import type { PriceAlert } from "@/lib/alerts";
import { money, pct } from "./format";
import { MARKET_DAYS, type MarketDays, type MarketSeries } from "@/lib/market";

type Data = {
  currency: string;
  days: number;
  coins: Record<string, MarketSeries>;
};

const PERIOD: Record<MarketDays, string> = {
  1: "24 hours",
  7: "7 days",
  30: "30 days",
};

function Change({ s, days }: { s?: MarketSeries; days: MarketDays }) {
  if (s?.changePct == null) return null;
  const up = s.changePct >= 0;
  return (
    <span className={up ? "up" : "down"}>
      {up ? "▲" : "▼"} {pct(s.changePct)}{" "}
      <span className="muted">in {PERIOD[days]}</span>
    </span>
  );
}

function CoinCard({
  s,
  days,
  cur,
  big,
}: {
  s?: MarketSeries;
  days: MarketDays;
  cur: { code: string; unit: string };
  big?: boolean;
}) {
  if (!s) return null;
  return (
    <div className={`card market-card${big ? " market-big" : ""}`}>
      <div className="market-head">
        <div>
          <p className="market-name">
            <strong>{s.symbol}</strong> <span className="muted">{s.name}</span>
          </p>
          <p className="market-price">{money(s.price, cur.code, cur.unit)}</p>
          <Change s={s} days={days} />
        </div>
        <p className="muted small market-hl">
          High {money(s.high, cur.code, cur.unit)}
          <br />
          Low {money(s.low, cur.code, cur.unit)}
        </p>
      </div>
      <MarketChart
        lines={[
          {
            label: s.symbol,
            points: s.points,
            className: s.symbol.toLowerCase(),
          },
        ]}
        days={days}
        code={cur.code}
        unit={cur.unit}
        height={big ? 260 : 160}
        label={`${s.name} price over the last ${PERIOD[days]}`}
      />
      {s.approx && (
        <p className="muted small">
          History converted from US dollars at today&apos;s rate.
        </p>
      )}
    </div>
  );
}

// SOL, BTC, ETH and the dollar coins in the visitor's own money, with 1D / 7D / 30D buttons.
export default function MarketSection({
  cur,
  alertsFull,
  onAddAlert,
}: {
  cur: { code: string; unit: string; name?: string };
  alertsFull: boolean;
  onAddAlert: (a: Omit<PriceAlert, "id" | "createdAt">) => Promise<boolean>;
}) {
  const [days, setDays] = useState<MarketDays>(7);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cur.code) return;
    let stop = false;
    setError("");
    fetch(`/api/market?currency=${cur.code}&days=${days}`)
      .then((r) => r.json())
      .then((j) => {
        if (stop) return;
        if (j.error) setError(j.error);
        else setData(j);
      })
      .catch(() => !stop && setError("Couldn't load market prices just now."));
    return () => {
      stop = true;
    };
  }, [cur.code, days]);

  const c = data?.coins;
  const usd = cur.code === "usd";
  const curName = cur.name || cur.code.toUpperCase();
  const stableApprox = c?.usdc?.approx || c?.usdt?.approx;

  return (
    <section id="market" className="landing-section market anchor">
      <div className="market-top">
        <div>
          <p className="eyebrow">Market</p>
          <h2 className="section-title">
            Solana, Bitcoin, Ethereum and dollar coins in {curName}
          </h2>
        </div>
        <div className="periods" role="group" aria-label="Time range">
          {MARKET_DAYS.map((d) => (
            <button
              key={d}
              className={d === days ? "on" : ""}
              aria-pressed={d === days}
              onClick={() => setDays(d)}
            >
              {d === 1 ? "1D" : `${d}D`}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {!c && !error && <p className="muted">Loading live prices…</p>}
      {c && data?.currency === cur.code && (
        <div className="market-grid">
          <CoinCard s={c.sol} days={days} cur={cur} big />
          <CoinCard s={c.btc} days={days} cur={cur} />
          <CoinCard s={c.eth} days={days} cur={cur} />
          <div className="card market-card market-wide">
            <div className="market-head">
              <div>
                <p className="market-name">
                  <strong>USDC and USDT</strong>{" "}
                  <span className="muted">dollar coins on Solana</span>
                </p>
                <p className="market-price">
                  {money(c.usdc?.price, cur.code, cur.unit)}
                </p>
                <Change s={c.usdc} days={days} />
              </div>
              <ul className="market-legend">
                <li>
                  <span className="mkey usdc" /> USDC{" "}
                  {money(c.usdc?.price, cur.code, cur.unit)}
                </li>
                <li>
                  <span className="mkey usdt" /> USDT{" "}
                  {money(c.usdt?.price, cur.code, cur.unit)}
                </li>
              </ul>
            </div>
            <MarketChart
              lines={[
                {
                  label: "USDC",
                  points: c.usdc?.points ?? [],
                  className: "usdc",
                },
                {
                  label: "USDT",
                  points: c.usdt?.points ?? [],
                  className: "usdt",
                },
              ]}
              days={days}
              code={cur.code}
              unit={cur.unit}
              height={160}
              label={`USDC and USDT price in ${curName} over the last ${PERIOD[days]}`}
            />
            <p className="muted small">
              {usd
                ? "Each coin is worth about one US dollar, so in dollars these lines stay flat. Pick your own currency to see how it moves against the dollar."
                : stableApprox
                  ? `Each coin is worth about one US dollar. Past rates for ${curName} aren't available, so this uses today's rate.`
                  : `Each coin is worth about one US dollar, so this shows how the ${curName} moves against the dollar. If the line goes up, the dollar costs more ${curName}. In US dollars it would stay flat at $1.`}
            </p>
          </div>
        </div>
      )}
      {cur.code && <TokenLookup cur={cur} alertsFull={alertsFull} onAddAlert={onAddAlert} />}
      <p className="muted small credit">Data by Coingecko API</p>
    </section>
  );
}
