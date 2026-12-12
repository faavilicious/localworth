"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import ShareCard from "./ShareCard";
import TopNav, {
  SectionBar,
  jumpTo,
  useActiveSection,
  type NavLink,
} from "./TopNav";
import ExampleCard from "./ExampleCard";
import SiteFooter from "./SiteFooter";
import Landing, { EXAMPLE_WALLET } from "./Landing";
import Faq from "./Faq";
import { AlertForm, AlertHits, AlertsCard, useAlerts } from "./Alerts";
import Watchlist from "./Watchlist";
import PriceTicker from "./PriceTicker";
import { useRouter, useSearchParams } from "next/navigation";
import type { HistoryPoint, Portfolio, Row } from "@/lib/types";
import Chart from "./Chart";
import { amount, guessCurrency, money, pct } from "./format";
import { shortAddress } from "@/lib/wallets";
import { riskText } from "./riskText";
import { summaryFacts, summaryText } from "@/lib/summary";

type Currency = { code: string; name: string; unit: string };
type PortfolioResponse = Portfolio & { pools: Record<string, string> };

const CREDIT = "Data by Coingecko API";

export default function LocalWorth() {
  const router = useRouter();
  const params = useSearchParams();
  const [address, setAddress] = useState(params.get("address") || "");
  const [currency, setCurrency] = useState(params.get("currency") || "");
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [history, setHistory] = useState<HistoryPoint[] | null>(null);
  const [loading, setLoading] = useState(false);
  // A shared link opens straight to a wallet, so skip the home page while it loads.
  const [linked, setLinked] = useState(!!params.get("address"));
  const [error, setError] = useState("");
  const [showUnpriced, setShowUnpriced] = useState(false);
  const [showHard, setShowHard] = useState(false);
  const [openRisk, setOpenRisk] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [openAlert, setOpenAlert] = useState<string | null>(null);
  const units: Record<string, string> = Object.fromEntries(
    currencies.map((c) => [c.code, c.unit]),
  );
  const al = useAlerts(units);

  useEffect(() => {
    if (!currency)
      setCurrency(localStorage.getItem("lw-currency") || guessCurrency());
    fetch("/api/currencies")
      .then((r) => r.json())
      .then((j) => j.currencies && setCurrencies(j.currencies))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(
    async (addr: string, cur: string) => {
      if (!addr || !cur) return;
      setLoading(true);
      setError("");
      setHistory(null);
      setAiText(null);
      router.replace(`/?address=${encodeURIComponent(addr)}&currency=${cur}`, {
        scroll: false,
      });
      try {
        const r = await fetch(
          `/api/portfolio?address=${encodeURIComponent(addr)}&currency=${cur}`,
        );
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Something went wrong.");
        setData(j);
        // Optional AI wording; the page has its own summary if this returns nothing.
        fetch(
          `/api/summary?address=${encodeURIComponent(addr)}&currency=${cur}`,
        )
          .then((x) => x.json())
          .then((x) => x.text && setAiText(x.text))
          .catch(() => {});
        const top = (j.rows as Row[]).slice(0, 8);
        if (top.length) {
          const tokens = top
            .map((t) => [t.mint, t.amount, j.pools?.[t.mint] || ""].join(":"))
            .join(",");
          fetch(
            `/api/history?currency=${cur}&days=7&tokens=${encodeURIComponent(tokens)}`,
          )
            .then((h) => h.json())
            .then((h) => setHistory(h.points || []))
            .catch(() => setHistory([]));
        } else setHistory([]);
      } catch (e) {
        setData(null);
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setLoading(false);
        setLinked(false);
      }
    },
    [router],
  );

  // Open straight to a wallet when the link has ?address=...
  useEffect(() => {
    const a = params.get("address");
    if (a && currency && !data && !loading) load(a, currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency]);

  function changeCurrency(c: string) {
    setCurrency(c);
    localStorage.setItem("lw-currency", c);
    if (data) load(data.address, c);
  }

  async function connectWallet() {
    const w = window as any;
    const provider = w.phantom?.solana ?? w.solflare ?? w.solana;
    if (!provider) {
      setError(
        "No Solana wallet found in this browser. Install Phantom or Solflare, or paste an address.",
      );
      return;
    }
    try {
      // Read-only: we only ask for the public address. Nothing is ever signed.
      const res = await provider.connect();
      const pk = (res?.publicKey ?? provider.publicKey)?.toString();
      if (pk) {
        setAddress(pk);
        load(pk, currency);
      }
    } catch {
      setError("The wallet didn't share its address.");
    }
  }

  function RiskBadge({ r }: { r: Row }) {
    if (!r.risk) return null;
    const high = r.risk.level === "high";
    return (
      <button
        type="button"
        className={high ? "badge risk-high" : "badge risk-caution"}
        aria-expanded={openRisk === r.mint}
        onClick={() => setOpenRisk(openRisk === r.mint ? null : r.mint)}
        title="See why"
      >
        {high ? "⚠ risky" : "caution"}
      </button>
    );
  }

  function RiskDetail({ r, cols }: { r: Row; cols: number }) {
    if (!r.risk || openRisk !== r.mint) return null;
    return (
      <tr className="risk-row">
        <td colSpan={cols}>
          <p className="risk-title">
            {r.risk.level === "high" ? "Warning signs" : "Something to watch"}{" "}
            for {r.symbol}:
          </p>
          <ul>
            {r.risk.reasons.map((x) => (
              <li key={x.kind}>{riskText(x, cur.code, cur.unit)}</li>
            ))}
          </ul>
          <p className="muted small">
            A warning to look closer, not financial advice. {CREDIT}
          </p>
        </td>
      </tr>
    );
  }

  const cautionCount = data ? data.rows.filter((r) => r.risk).length : 0;

  const cur = data?.currency ??
    currencies.find((c) => c.code === currency) ?? {
      code: currency || "usd",
      name: "",
      unit: "",
    };
  const up = (data?.change24h ?? 0) >= 0;
  const wallets = data?.wallets ?? (data ? [data.address] : []);

  const home = !data && !loading && !linked;
  const links: NavLink[] = data
    ? [
        { id: "overview", label: "Total" },
        { id: "summary", label: "Summary" },
        { id: "tokens", label: "Tokens" },
        ...(data.hardToSell.length
          ? [{ id: "hard", label: "Hard to sell" }]
          : []),
        { id: "watchlist", label: "Watchlist" },
        { id: "share", label: "Share" },
      ]
    : home
      ? [
          { id: "market", label: "Market" },
          { id: "how", label: "How it works" },
          { id: "features", label: "Features" },
          { id: "watchlist", label: "Watchlist" },
          { id: "faq", label: "FAQ" },
        ]
      : [];
  const active = useActiveSection(links.map((l) => l.id));

  function goHome() {
    setData(null);
    setHistory(null);
    setAddress("");
    setError("");
    setLinked(false);
    router.replace("/", { scroll: false });
    window.scrollTo({ top: 0 });
  }

  const hardShown = data
    ? showHard
      ? data.hardToSell
      : data.hardToSell.slice(0, 10)
    : [];

  const searchForm = (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        load(address.trim(), currency);
      }}
    >
      <input
        aria-label="Solana wallet address"
        placeholder="Paste a Solana wallet address, or a few with commas"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        spellCheck={false}
        autoComplete="off"
      />
      <select
        aria-label="Currency"
        value={currency}
        onChange={(e) => changeCurrency(e.target.value)}
      >
        {currencies.length === 0 && currency && (
          <option value={currency}>{currency.toUpperCase()}</option>
        )}
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code.toUpperCase()} · {c.name}
          </option>
        ))}
      </select>
      <button type="submit" disabled={loading || !address.trim()}>
        {loading ? "Checking…" : "Check value"}
      </button>
      <button type="button" className="ghost" onClick={connectWallet}>
        Connect wallet
      </button>
    </form>
  );

  return (
    <main>
      <PriceTicker cur={currency ? cur : { code: "", unit: "" }} />
      <TopNav links={links} active={active} wallet={!!data} onHome={goHome} />

      {home ? (
        <section className="hero-grid">
          <div className="hero-main">
            <h1 className="hero-title">
              Your Solana wallet, <span>in your own money.</span>
            </h1>
            <p className="hero-text">
              See what any wallet is worth in naira, rupees, pesos or about 80
              other currencies. Small long-tail tokens included, with a warning
              when one looks risky.
            </p>
            {searchForm}
            <p className="try">
              No wallet handy?{" "}
              <button
                type="button"
                className="link"
                onClick={() => {
                  setAddress(EXAMPLE_WALLET);
                  load(EXAMPLE_WALLET, currency);
                }}
              >
                Try an example wallet
              </button>
            </p>
          </div>
          <ExampleCard cur={currency ? cur : { code: "", unit: "" }} />
        </section>
      ) : (
        <header className="wallet-head">
          <p className="tagline">
            What your Solana wallet is worth, in your own money. Small tokens
            too.
          </p>
          {searchForm}
        </header>
      )}

      {error && <p className="error">{error}</p>}

      <AlertHits hits={al.justFired} units={units} onDismiss={al.dismiss} />

      {data && <SectionBar links={links} active={active} />}

      {data && (
        <div className="results">
          {data.sample && (
            <p className="sample">Sample data for testing, not real prices.</p>
          )}
          <section id="overview" className="card total">
            <div className="overview-grid">
              <div className="overview-num">
                <p className="label">
                  {wallets.length > 1
                    ? `Value of ${wallets.length} wallets added together`
                    : "Wallet value"}{" "}
                  in {cur.name || cur.code.toUpperCase()}
                </p>
                {wallets.length > 1 && (
                  <p className="wallet-chips">
                    {wallets.map((w) => (
                      <span key={w} className="chip" title={w}>
                        {shortAddress(w)}
                      </span>
                    ))}
                  </p>
                )}
                <p className="big">{money(data.total, cur.code, cur.unit)}</p>
                <p className={up ? "change up" : "change down"}>
                  {up ? "▲" : "▼"}{" "}
                  {money(Math.abs(data.change24h), cur.code, cur.unit)} (
                  {pct(data.change24hPct)}) in the last 24 hours
                </p>
                {cautionCount > 0 && (
                  <p className="risk-summary">
                    ⚠ {cautionCount} token{cautionCount > 1 ? "s" : ""} in{" "}
                    {wallets.length > 1 ? "these wallets" : "this wallet"} show
                    {cautionCount > 1 ? "" : "s"} warning signs
                    {data.riskyCount > 0
                      ? ` (${data.riskyCount} look${data.riskyCount > 1 ? "" : "s"} risky)`
                      : ""}
                    .{" "}
                    <a
                      href="#tokens"
                      onClick={(e) => {
                        e.preventDefault();
                        jumpTo("tokens");
                      }}
                    >
                      See them in the token list
                    </a>
                  </p>
                )}
              </div>
              <div className="overview-chart">
                <p className="label small">Last 7 days</p>
                {history === null ? (
                  <p className="muted">Loading chart…</p>
                ) : (
                  <Chart points={history} code={cur.code} unit={cur.unit} />
                )}
              </div>
            </div>
            <p className="credit">{CREDIT}</p>
          </section>

          <section id="summary" className="card summary">
            <h2>In plain words</h2>
            {aiText ? (
              <p>{aiText}</p>
            ) : (
              <p>{summaryText(summaryFacts(data, history)).join(" ")}</p>
            )}
            <p className="credit">
              {aiText
                ? "Written by Claude from the numbers on this page. "
                : ""}
              Not financial advice. {CREDIT}
            </p>
          </section>

          <section id="tokens" className="card">
            <h2>
              Tokens <span className="muted">({data.rows.length} priced)</span>
            </h2>
            <p className="muted small section-note">
              Tap a warning badge to see why, or the bell to set a price alert.
            </p>
            {data.rows.length === 0 && (
              <p className="muted">No priced tokens in this wallet.</p>
            )}
            <table>
              <thead>
                <tr>
                  <th>Token</th>
                  <th className="num wide">Amount</th>
                  <th className="num wide">Price</th>
                  <th className="num">Value</th>
                  <th className="num">24h</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <Fragment key={r.mint}>
                    <tr>
                      <td>
                        <div className="token">
                          {r.image ? (
                            <img src={r.image} alt="" width={24} height={24} />
                          ) : (
                            <span className="dot-logo">{r.symbol[0]}</span>
                          )}
                          <div>
                            <strong>{r.symbol}</strong>
                            {r.longTail && (
                              <span
                                className="badge"
                                title="Small or newly listed token, priced from on-chain trading"
                              >
                                long tail
                              </span>
                            )}
                            <RiskBadge r={r} />
                            <button
                              type="button"
                              className="badge bell"
                              aria-label={`Set a price alert for ${r.symbol}`}
                              aria-expanded={openAlert === r.mint}
                              title="Price alert"
                              onClick={() =>
                                setOpenAlert(
                                  openAlert === r.mint ? null : r.mint,
                                )
                              }
                            >
                              🔔
                            </button>
                            <div className="muted small">{r.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="num wide">{amount(r.amount)}</td>
                      <td className="num wide">
                        {money(r.price, cur.code, cur.unit, { small: true })}
                      </td>
                      <td className="num">
                        {money(r.value, cur.code, cur.unit, { small: true })}
                        <div className="muted small narrow">
                          {amount(r.amount)} ×{" "}
                          {money(r.price, cur.code, cur.unit, { small: true })}
                        </div>
                      </td>
                      <td
                        className={`num ${(r.change24hPct ?? 0) >= 0 ? "up" : "down"}`}
                      >
                        {pct(r.change24hPct)}
                      </td>
                    </tr>
                    <RiskDetail r={r} cols={5} />
                    {openAlert === r.mint && (
                      <AlertForm
                        symbol={r.symbol}
                        mint={r.mint}
                        price={r.price}
                        cur={cur}
                        cols={5}
                        full={al.full}
                        onAdd={al.add}
                        onClose={() => setOpenAlert(null)}
                      />
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {data.dustCount > 0 && (
              <p className="muted small">
                {data.dustCount} tiny leftover{data.dustCount > 1 ? "s" : ""}{" "}
                worth less than one US cent hidden.
              </p>
            )}
            {data.unpriced.length > 0 && (
              <p className="muted small">
                <button
                  className="link"
                  onClick={() => setShowUnpriced(!showUnpriced)}
                >
                  {data.unpriced.length} token
                  {data.unpriced.length > 1 ? "s" : ""} with no market price
                  found
                </button>
                {showUnpriced && (
                  <span>: {data.unpriced.map((u) => u.symbol).join(", ")}</span>
                )}
              </p>
            )}
            <p className="credit">{CREDIT}</p>
          </section>

          {data.hardToSell.length > 0 && (
            <section id="hard" className="card">
              <h2>
                Hard to sell{" "}
                <span className="muted">
                  ({data.hardToSell.length}, not counted in the total)
                </span>
              </h2>
              <p className="muted small">
                These tokens have a price, but almost nobody trades them, so you
                likely couldn&apos;t sell them for that much. Their quoted value
                would be{" "}
                {money(
                  data.hardToSell.reduce((s, r) => s + (r.value ?? 0), 0),
                  cur.code,
                  cur.unit,
                )}
                .
              </p>
              <table className="hard-table">
                <tbody>
                  {hardShown.map((r) => (
                    <Fragment key={r.mint}>
                      <tr>
                        <td>
                          <strong>{r.symbol}</strong>
                          <RiskBadge r={r} />
                          <div className="muted small">{r.name}</div>
                        </td>
                        <td className="num">{amount(r.amount)}</td>
                        <td className="num muted">
                          {money(r.value, cur.code, cur.unit, {
                            small: true,
                          }).replace(/\u00a0/g, " ")}
                        </td>
                      </tr>
                      <RiskDetail r={r} cols={3} />
                    </Fragment>
                  ))}
                </tbody>
              </table>
              {data.hardToSell.length > 10 && (
                <p className="muted small">
                  <button
                    className="link"
                    onClick={() => setShowHard(!showHard)}
                  >
                    {showHard
                      ? "Show fewer"
                      : `Show all ${data.hardToSell.length}`}
                  </button>
                </p>
              )}
              <p className="credit">{CREDIT}</p>
            </section>
          )}
        </div>
      )}

      {home && <Landing cur={currency ? cur : { code: "", unit: "" }} alertsFull={al.full} onAddAlert={al.add} />}

      {!loading && (
        <section id="watchlist" className="anchor">
          <Watchlist cur={cur} alertsFull={al.full} onAddAlert={al.add} />
        </section>
      )}

      <AlertsCard
        alerts={al.alerts}
        prices={al.prices}
        permission={al.permission}
        units={units}
        onRemove={al.remove}
      />

      {data && (
        <section id="share" className="anchor">
          <ShareCard data={data} />
        </section>
      )}

      {home && <Faq />}

      <SiteFooter
        onJump={(id) => {
          if (document.getElementById(id)) jumpTo(id);
          else {
            goHome();
            setTimeout(() => jumpTo(id), 80);
          }
        }}
      />
    </main>
  );
}
