"use client";
import { useEffect, useRef, useState } from "react";
import MarketChart from "./MarketChart";
import { AlertForm } from "./Alerts";
import { money, pct } from "./format";
import { riskText } from "./riskText";
import { shortAddress } from "@/lib/wallets";
import { MARKET_DAYS, type MarketDays } from "@/lib/market";
import type { TokenView } from "@/lib/tokenview";
import type { PriceAlert } from "@/lib/alerts";
import {
  MAX_WATCH,
  WATCH_EVENT,
  WATCH_KEY,
  addToWatchlist,
  parseWatchlist,
  type FoundToken,
  type WatchItem,
} from "@/lib/watchlist";

type CurrencyLike = { code: string; unit: string; name?: string };
type Picked = WatchItem & { lookalike?: boolean };

const PERIOD: Record<MarketDays, string> = { 1: "24 hours", 7: "7 days", 30: "30 days" };

// A mix of big and small Solana tokens to try with one tap.
const QUICK: Picked[] = [
  { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter" },
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "Bonk", name: "Bonk" },
  { mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", symbol: "WIF", name: "dogwifhat" },
  { mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", symbol: "POPCAT", name: "Popcat" },
];

function readWatchlist(): WatchItem[] {
  try {
    return parseWatchlist(localStorage.getItem(WATCH_KEY));
  } catch {
    return [];
  }
}

// Search any Solana token, from the biggest to brand-new ones, and see its chart in your own money.
export default function TokenLookup({
  cur,
  alertsFull,
  onAddAlert,
}: {
  cur: CurrencyLike;
  alertsFull: boolean;
  onAddAlert: (a: Omit<PriceAlert, "id" | "createdAt">) => Promise<boolean>;
}) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<FoundToken[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [days, setDays] = useState<MarketDays>(7);
  const [view, setView] = useState<TokenView | null>(null);
  const [viewKey, setViewKey] = useState("");
  const [error, setError] = useState("");
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [alertOpen, setAlertOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [note, setNote] = useState("");
  const searchSeq = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => setWatched(new Set(readWatchlist().map((x) => x.mint)));
    load();
    window.addEventListener(WATCH_EVENT, load);
    return () => window.removeEventListener(WATCH_EVENT, load);
  }, []);

  // Search as you type, after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setFound(null);
      setSearching(false);
      return;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const j = await r.json();
        if (seq !== searchSeq.current) return;
        setFound(r.ok ? j.tokens ?? [] : []);
      } catch {
        if (seq === searchSeq.current) setFound([]);
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    }, 400);
    return () => clearTimeout(id);
  }, [query]);

  // The picked token's price, chart and risk check.
  const key = picked ? `${picked.mint}|${cur.code}|${days}` : "";
  useEffect(() => {
    if (!picked || !cur.code) return;
    let stop = false;
    setError("");
    fetch(`/api/token?mint=${picked.mint}&currency=${cur.code}&days=${days}`)
      .then(async (r) => ({ ok: r.ok, j: await r.json() }))
      .then(({ ok, j }) => {
        if (stop) return;
        if (!ok || j.error) {
          setView(null);
          setError(j.error || "Couldn't load that token just now.");
        } else {
          setView(j.token);
          setViewKey(`${picked.mint}|${cur.code}|${days}`);
        }
      })
      .catch(() => !stop && setError("Couldn't load that token just now."));
    return () => {
      stop = true;
    };
  }, [picked, cur.code, days]);

  const pick = (t: Picked) => {
    setPicked({ mint: t.mint, symbol: t.symbol, name: t.name, lookalike: t.lookalike });
    setQuery("");
    setFound(null);
    setAlertOpen(false);
    setRiskOpen(false);
    setNote("");
    if (view?.mint !== t.mint) setView(null);
    setTimeout(() => boxRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  };

  const watch = () => {
    if (!view) return;
    const list = readWatchlist();
    if (list.length >= MAX_WATCH) return setNote(`Your watchlist is full (${MAX_WATCH} tokens). Remove one to add another.`);
    try {
      localStorage.setItem(WATCH_KEY, JSON.stringify(addToWatchlist(list, view)));
    } catch {}
    window.dispatchEvent(new Event(WATCH_EVENT));
    setNote(`${view.symbol} is on your watchlist, further down this page.`);
  };

  const fresh = view && viewKey === key;
  const loading = picked && !fresh && !error;
  const s = view?.series;
  const up = (s?.changePct ?? 0) >= 0;
  const curName = cur.name || cur.code.toUpperCase();

  return (
    <div className="card market-card market-wide lookup" ref={boxRef}>
      <div className="market-head">
        <div>
          <p className="market-name">
            <strong>Look up any Solana token</strong>
          </p>
          <p className="muted small lookup-sub">
            From the biggest coins to brand-new ones. Search a name or paste a token address to see its chart in {curName}.
          </p>
        </div>
        {picked && (
          <div className="periods" role="group" aria-label="Time range for this token">
            {MARKET_DAYS.map((d) => (
              <button key={d} className={d === days ? "on" : ""} aria-pressed={d === days} onClick={() => setDays(d)}>
                {d}D
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="watch-search">
        <input
          aria-label="Search a token by name or paste its address"
          placeholder="Search a token by name, or paste its address"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {query.trim().length >= 2 && (
        <ul className="watch-results" aria-live="polite">
          {searching && found === null && <li className="muted small">Searching…</li>}
          {found?.length === 0 && !searching && <li className="muted small">No Solana token found for that.</li>}
          {found?.map((t) => (
            <li key={t.mint}>
              <span className="token">
                {t.image ? <img src={t.image} alt="" width={22} height={22} /> : <span className="dot-logo">{t.symbol[0]}</span>}
                <span>
                  <strong>{t.symbol}</strong> <span className="muted small">{t.name}</span>
                  {t.lookalike && (
                    <span
                      className="badge risk"
                      title="Another token in this list has the same symbol and is the listed or bigger one, so this one could be a copy"
                    >
                      possible copy
                    </span>
                  )}
                  <span className="chip" title={t.mint}>
                    {shortAddress(t.mint)}
                  </span>
                  {t.liquidityUsd != null && (
                    <span className="muted small"> · {money(t.liquidityUsd, "usd", "$", { small: true })} in its biggest trading pool</span>
                  )}
                </span>
              </span>
              <button type="button" className="link" onClick={() => pick(t)}>
                Show chart
              </button>
            </li>
          ))}
        </ul>
      )}

      {!picked && !query && (
        <p className="small starters">
          <span className="muted">Try: </span>
          {QUICK.map((q) => (
            <button key={q.mint} type="button" className="chip-button" onClick={() => pick(q)}>
              {q.symbol}
            </button>
          ))}
        </p>
      )}

      {loading && <p className="muted">Loading {picked?.symbol}…</p>}
      {error && <p className="error">{error}</p>}

      {fresh && view && s && (
        <div className="lookup-result">
          <div className="market-head">
            <div>
              <div className="lookup-token">
                {view.image ? <img src={view.image} alt="" width={32} height={32} /> : <span className="dot-logo">{view.symbol[0]}</span>}
                <p className="market-name">
                  <strong>{view.symbol}</strong> <span className="muted">{view.name}</span>
                  {view.longTail && (
                    <span className="badge" title="Small or newly listed token, priced from on-chain trading">
                      long tail
                    </span>
                  )}
                  {picked?.lookalike && <span className="badge risk">possible copy</span>}
                  {view.risk && (
                    <button
                      type="button"
                      className={view.risk.level === "high" ? "badge risk-high" : "badge risk-caution"}
                      aria-expanded={riskOpen}
                      onClick={() => setRiskOpen(!riskOpen)}
                    >
                      {view.risk.level === "high" ? "⚠ risky" : "caution"}
                    </button>
                  )}
                </p>
              </div>
              <p className="market-price">{money(view.price, cur.code, cur.unit, { small: true })}</p>
              {s.changePct != null && (
                <span className={up ? "up" : "down"}>
                  {up ? "▲" : "▼"} {pct(s.changePct)} <span className="muted">in {PERIOD[days]}</span>
                </span>
              )}
            </div>
            <p className="muted small market-hl">
              High {money(s.high, cur.code, cur.unit, { small: true })}
              <br />
              Low {money(s.low, cur.code, cur.unit, { small: true })}
            </p>
          </div>

          {view.risk && riskOpen && (
            <div className="lookup-risk">
              <p className="risk-title">{view.risk.level === "high" ? "Warning signs" : "Something to watch"}</p>
              <ul>
                {view.risk.reasons.map((x) => (
                  <li key={x.kind}>{riskText(x, cur.code, cur.unit)}</li>
                ))}
              </ul>
              <p className="muted small">A warning to look closer, not financial advice.</p>
            </div>
          )}

          <MarketChart
            lines={[{ label: view.symbol, points: s.points, className: "pick" }]}
            days={days}
            code={cur.code}
            unit={cur.unit}
            height={220}
            label={`${view.name} price over the last ${PERIOD[days]}`}
          />

          <dl className="lookup-facts">
            <div>
              <dt>Today</dt>
              <dd className={(view.change24hPct ?? 0) >= 0 ? "up" : "down"}>{pct(view.change24hPct)}</dd>
            </div>
            <div>
              <dt>In its trading pools</dt>
              <dd>{money(view.liquidity, cur.code, cur.unit)}</dd>
            </div>
            <div>
              <dt>Traded in 24 hours</dt>
              <dd>{money(view.volume24h, cur.code, cur.unit)}</dd>
            </div>
            <div>
              <dt>Market value</dt>
              <dd>{money(view.marketCap, cur.code, cur.unit)}</dd>
            </div>
          </dl>

          {view.longTail && !view.risk && (
            <p className="muted small">No warning signs found in its on-chain data. Small tokens can still move fast.</p>
          )}
          {(s.approx || view.source === "pools") && (
            <p className="muted small">
              {view.source === "pools" ? "Chart built from on-chain trades" : "Chart"}
              {s.approx ? ", converted from US dollars at today's rate." : "."}
            </p>
          )}

          <div className="lookup-actions">
            {watched.has(view.mint) ? (
              <span className="muted small">On your watchlist</span>
            ) : (
              <button type="button" className="primary" onClick={watch}>
                + Watch
              </button>
            )}
            <button type="button" aria-expanded={alertOpen} onClick={() => setAlertOpen(!alertOpen)}>
              🔔 Price alert
            </button>
            <span className="chip" title={view.mint}>
              {shortAddress(view.mint)}
            </span>
          </div>
          {note && <p className="small">{note}</p>}
          {alertOpen && (
            <AlertForm
              inline
              symbol={view.symbol}
              mint={view.mint}
              price={view.price}
              cur={cur}
              full={alertsFull}
              onAdd={async (a) => {
                const ok = await onAddAlert(a);
                if (ok) setNote(`Alert set for ${view.symbol}. Keep LocalWorth open in a tab to get it.`);
                return ok;
              }}
              onClose={() => setAlertOpen(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}
