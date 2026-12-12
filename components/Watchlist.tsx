"use client";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  MAX_WATCH,
  WATCH_EVENT,
  WATCH_KEY,
  addToWatchlist,
  parseWatchlist,
  removeFromWatchlist,
  type FoundToken,
  type WatchItem,
} from "@/lib/watchlist";
import type { PriceAlert } from "@/lib/alerts";
import { AlertForm } from "./Alerts";
import { money, pct } from "./format";
import { shortAddress } from "@/lib/wallets";

const CREDIT = "Data by Coingecko API";
const REFRESH_MS = 60_000;

// Big, well-known tokens to start with, so the list isn't empty on day one.
const STARTERS: WatchItem[] = [
  { mint: "So11111111111111111111111111111111111111112", symbol: "SOL", name: "Solana" },
  { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter" },
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "Bonk", name: "Bonk" },
];

type Quote = { price: number | null; change24hPct: number | null; image: string | null; longTail: boolean };
type CurrencyLike = { code: string; unit: string; name?: string };

export default function Watchlist({
  cur,
  alertsFull,
  onAddAlert,
}: {
  cur: CurrencyLike;
  alertsFull: boolean;
  onAddAlert: (a: Omit<PriceAlert, "id" | "createdAt">) => Promise<boolean>;
}) {
  const [list, setList] = useState<WatchItem[]>([]);
  const [ready, setReady] = useState(false);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<FoundToken[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState("");
  const [openAlert, setOpenAlert] = useState<string | null>(null);
  const searchSeq = useRef(0);

  useEffect(() => {
    const load = () => {
      try {
        setList(parseWatchlist(localStorage.getItem(WATCH_KEY)));
      } catch {}
    };
    load();
    setReady(true);
    // The token lookup in the Market section can add to the watchlist too.
    window.addEventListener(WATCH_EVENT, load);
    return () => window.removeEventListener(WATCH_EVENT, load);
  }, []);

  const save = useCallback((next: WatchItem[]) => {
    setList(next);
    try {
      localStorage.setItem(WATCH_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  // Prices for the watched tokens, in the chosen currency, refreshed every minute.
  const mintsKey = list.map((x) => x.mint).join(",");
  useEffect(() => {
    if (!mintsKey || !cur.code) return;
    let stop = false;
    const get = async () => {
      try {
        const r = await fetch(`/api/watch?currency=${cur.code}&mints=${mintsKey}`);
        const j = await r.json();
        if (!r.ok || stop) return;
        const next: Record<string, Quote> = {};
        for (const t of j.tokens ?? []) next[t.mint] = { price: t.price, change24hPct: t.change24hPct, image: t.image, longTail: t.longTail };
        setQuotes(next);
      } catch {}
    };
    get();
    const id = setInterval(get, REFRESH_MS);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [mintsKey, cur.code]);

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

  const add = (t: WatchItem) => {
    if (list.length >= MAX_WATCH) return setMsg(`Your watchlist is full (${MAX_WATCH} tokens). Remove one to add another.`);
    setMsg("");
    save(addToWatchlist(list, t));
    setQuery("");
    setFound(null);
  };

  if (!ready) return null;
  const watched = new Set(list.map((x) => x.mint));
  const starters = STARTERS.filter((s) => !watched.has(s.mint));

  return (
    <div className="card watchlist">
      <h2>
        Watchlist {list.length > 0 && <span className="muted">({list.length})</span>}
      </h2>
      <p className="muted small">Follow any Solana token in your own money, no wallet needed. Saved only in this browser.</p>

      <div className="watch-search">
        <input
          aria-label="Find a token to watch"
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
                    <span className="badge risk" title="Another token in this list has the same symbol and is the listed or bigger one, so this one could be a copy">
                      possible copy
                    </span>
                  )}
                  <span className="chip" title={t.mint}>{shortAddress(t.mint)}</span>
                  {t.liquidityUsd != null && (
                    <span className="muted small"> · {money(t.liquidityUsd, "usd", "$", { small: true })} in its biggest trading pool</span>
                  )}
                </span>
              </span>
              {watched.has(t.mint) ? (
                <span className="muted small">Watching</span>
              ) : (
                <button type="button" className="link" onClick={() => add(t)}>
                  Add
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {starters.length > 0 && list.length < 3 && !query && (
        <p className="small starters">
          <span className="muted">Quick add: </span>
          {starters.map((s) => (
            <button key={s.mint} type="button" className="chip-button" onClick={() => add(s)}>
              + {s.symbol}
            </button>
          ))}
        </p>
      )}
      {msg && <p className="small error-text">{msg}</p>}

      {list.length > 0 && (
        <table className="watch-table">
          <thead>
            <tr>
              <th>Token</th>
              <th className="num">Price</th>
              <th className="num">24h</th>
              <th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {list.map((t) => {
              const q = quotes[t.mint];
              return (
                <Fragment key={t.mint}>
                  <tr>
                    <td>
                      <div className="token">
                        {q?.image ? <img src={q.image} alt="" width={24} height={24} /> : <span className="dot-logo">{t.symbol[0]}</span>}
                        <div>
                          <strong>{t.symbol}</strong>
                          {q?.longTail && <span className="badge" title="Small or newly listed token, priced from on-chain trading">long tail</span>}
                          <button
                            type="button"
                            className="badge bell"
                            aria-label={`Set a price alert for ${t.symbol}`}
                            aria-expanded={openAlert === t.mint}
                            title="Price alert"
                            onClick={() => setOpenAlert(openAlert === t.mint ? null : t.mint)}
                          >
                            🔔
                          </button>
                          <div className="muted small">{t.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num">{q ? money(q.price, cur.code, cur.unit, { small: true }) : "…"}</td>
                    <td className={`num ${(q?.change24hPct ?? 0) >= 0 ? "up" : "down"}`}>{q ? pct(q.change24hPct) : ""}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="link remove"
                        aria-label={`Stop watching ${t.symbol}`}
                        title="Remove"
                        onClick={() => save(removeFromWatchlist(list, t.mint))}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                  {openAlert === t.mint && (
                    <AlertForm
                      symbol={t.symbol}
                      mint={t.mint}
                      price={q?.price ?? null}
                      cur={cur}
                      cols={4}
                      full={alertsFull}
                      onAdd={onAddAlert}
                      onClose={() => setOpenAlert(null)}
                    />
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="credit">{CREDIT}</p>
    </div>
  );
}
