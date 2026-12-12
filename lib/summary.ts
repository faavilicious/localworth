// A plain-words summary of a wallet, built from numbers we already have. No AI needed.
// The optional AI version (app/api/summary) only rewrites these same facts.
import type { HistoryPoint, Portfolio } from "./types";
import { money } from "../components/format.ts";

export type SummaryFacts = {
  total: string;
  change: { dir: "up" | "down"; pct: string; amount: string } | null;
  top: { symbol: string; sharePct: number } | null;
  week: { dir: "up" | "down"; pct: string; low: string; high: string } | null;
  mover: { symbol: string; dir: "up" | "down"; pct: string } | null;
  risky: number;
  caution: number;
  hard: { count: number; quoted: string } | null;
  tokens: number;
  wallets: number;
};

// Token symbols come from the blockchain and anyone can set them, so keep them short and plain.
export function safeSymbol(s: string) {
  const clean = s.replace(/[^A-Za-z0-9$_-]/g, "").slice(0, 12);
  return clean || "a token";
}

const pct1 = (n: number) => `${Math.abs(n).toFixed(1)}%`;

export function summaryFacts(p: Portfolio, history?: HistoryPoint[] | null): SummaryFacts {
  const { code, unit } = p.currency;
  const m = (v: number) => money(v, code, unit);
  const top = p.rows[0] && p.total > 0 ? { symbol: safeSymbol(p.rows[0].symbol), sharePct: Math.round(((p.rows[0].value ?? 0) / p.total) * 100) } : null;

  let week: SummaryFacts["week"] = null;
  if (history && history.length >= 2 && history[0].value > 0) {
    const first = history[0].value;
    const last = history[history.length - 1].value;
    const vals = history.map((h) => h.value);
    const ch = ((last - first) / first) * 100;
    week = { dir: ch >= 0 ? "up" : "down", pct: pct1(ch), low: m(Math.min(...vals)), high: m(Math.max(...vals)) };
  }

  // Biggest mover among holdings big enough to matter (at least 0.1% of the wallet).
  const movers = p.rows.filter(
    (r) => r.change24hPct != null && Math.abs(r.change24hPct) >= 5 && (r.value ?? 0) >= p.total * 0.001,
  );
  movers.sort((a, b) => Math.abs(b.change24hPct!) - Math.abs(a.change24hPct!));
  const mv = movers[0];
  const mover = mv ? { symbol: safeSymbol(mv.symbol), dir: (mv.change24hPct! >= 0 ? "up" : "down") as "up" | "down", pct: pct1(mv.change24hPct!) } : null;

  const quoted = p.hardToSell.reduce((t, r) => t + (r.value ?? 0), 0);
  return {
    total: m(p.total),
    change:
      p.change24hPct == null
        ? null
        : { dir: p.change24h >= 0 ? "up" : "down", pct: pct1(p.change24hPct), amount: m(Math.abs(p.change24h)) },
    top,
    week,
    mover,
    risky: p.riskyCount,
    caution: p.rows.filter((r) => r.risk).length,
    hard: p.hardToSell.length ? { count: p.hardToSell.length, quoted: m(quoted) } : null,
    tokens: p.rows.length,
    wallets: p.wallets?.length || 1,
  };
}

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function summaryText(f: SummaryFacts): string[] {
  const many = (f.wallets ?? 1) > 1;
  const subject = many ? `These ${f.wallets} wallets together` : "This wallet";
  const verb = many ? "are" : "is";
  if (f.tokens === 0) return [`${subject} ${many ? "hold" : "holds"} nothing we could put a price on right now.`];
  const out: string[] = [];
  out.push(
    f.change
      ? `${subject} ${verb} worth ${f.total}, ${f.change.dir} ${f.change.pct} (${f.change.amount}) since yesterday.`
      : `${subject} ${verb} worth ${f.total}.`,
  );
  if (f.top && f.tokens > 1) {
    out.push(
      f.top.sharePct >= 50
        ? `${f.top.sharePct}% of it is in ${f.top.symbol}, so ${f.top.symbol}'s price moves ${many ? "them" : "this wallet"} the most.`
        : `It's spread out: the biggest holding, ${f.top.symbol}, is ${f.top.sharePct}% of it.`,
    );
  }
  if (f.week) out.push(`Over the last 7 days it went ${f.week.dir} ${f.week.pct}, moving between ${f.week.low} and ${f.week.high}.`);
  if (f.mover) out.push(`The biggest mover today is ${f.mover.symbol}, ${f.mover.dir} ${f.mover.pct}.`);
  if (f.risky) out.push(`${s(f.risky, "small token")} ${f.risky === 1 ? "looks" : "look"} risky, so check the warning badges before buying more.`);
  else if (f.caution) out.push(`${s(f.caution, "small token")} ${f.caution === 1 ? "shows" : "show"} warning signs worth a look.`);
  if (f.hard)
    out.push(
      `${s(f.hard.count, "token")} ${f.hard.count === 1 ? "has" : "have"} a price but almost no buyers, so ${f.hard.quoted} of quoted value is left out of the total.`,
    );
  return out;
}
