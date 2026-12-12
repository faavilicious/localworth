import MarketSection from "./MarketSection";
import type { PriceAlert } from "@/lib/alerts";

// The home page shown before a wallet is loaded.
const FEATURES: { title: string; text: string; icon: string }[] = [
  {
    title: "Your own money",
    text: "Naira, rupees, pesos, shillings, euros and about 75 more. No mental maths from dollars.",
    icon: "M12 3v18M17 7.5c0-1.9-2.2-3.5-5-3.5S7 5.6 7 7.5 9.2 11 12 11.5s5 1.6 5 3.5-2.2 3.5-5 3.5-5-1.6-5-3.5",
  },
  {
    title: "Small tokens too",
    text: "Long-tail tokens are priced from live on-chain trading, where most wallets just show a blank.",
    icon: "M4 18l5-6 4 3 7-9M20 6v5M20 6h-5",
  },
  {
    title: "Risk check",
    text: "A warning badge when a small token looks off: brand-new pool, freezable, a few wallets own it all.",
    icon: "M12 3l9 16H3L12 3zM12 10v4M12 17h.01",
  },
  {
    title: "In plain words",
    text: "A short summary of the wallet: what it's worth, what moves it, and what to watch.",
    icon: "M4 6h16M4 11h16M4 16h10",
  },
  {
    title: "Price alerts",
    text: "Pick a price in your currency and get a browser notification when a token gets there.",
    icon: "M6 16V11a6 6 0 1112 0v5l2 2H4l2-2zM10 20a2 2 0 004 0",
  },
  {
    title: "Share on X",
    text: "A clean picture of the wallet's value in your currency, ready to post.",
    icon: "M4 12v7h16v-7M12 3v12M7 8l5-5 5 5",
  },
  {
    title: "Watchlist",
    text: "Follow any Solana token in your own money, no wallet needed. Search by name or paste an address.",
    icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  },
  {
    title: "Several wallets",
    text: "Paste up to 5 addresses, separated by commas, and see them added together.",
    icon: "M4 7h16v12H4zM8 7V5h8v2M4 12h16",
  },
  {
    title: "Light or dark",
    text: "Switch with the button at the top. LocalWorth remembers your choice.",
    icon: "M21 13A9 9 0 1111 3a7 7 0 0010 10z",
  },
];

// A well-known public wallet, used only as an example.
export const EXAMPLE_WALLET = "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";

const STATS: { big: string; text: string }[] = [
  { big: "About 80", text: "currencies, from naira to pesos" },
  { big: "Any", text: "Solana token, even tiny new ones" },
  { big: "5", text: "wallets added together at once" },
  { big: "0", text: "sign-ups, keys or fees" },
];

const STEPS: { title: string; text: string }[] = [
  {
    title: "Paste or connect",
    text: "Paste any Solana wallet address, or a few with commas, or connect yours. LocalWorth only reads the public address and never asks you to sign anything.",
  },
  {
    title: "Pick your money",
    text: "Choose from about 80 currencies. LocalWorth guesses yours from your browser and remembers your choice.",
  },
  {
    title: "Scroll through it all",
    text: "One page shows the total and today's change, a plain-words summary, every token with risk warnings and alerts, your watchlist and a card to share.",
  },
];

// The home page parts shown under the search box before a wallet is loaded.
export default function Landing({
  cur,
  alertsFull,
  onAddAlert,
}: {
  cur: { code: string; unit: string; name?: string };
  alertsFull: boolean;
  onAddAlert: (a: Omit<PriceAlert, "id" | "createdAt">) => Promise<boolean>;
}) {
  return (
    <>
      <section className="stats" aria-label="LocalWorth in numbers">
        {STATS.map((s) => (
          <div key={s.text} className="stat">
            <p className="stat-big">{s.big}</p>
            <p className="stat-text">{s.text}</p>
          </div>
        ))}
      </section>

      <MarketSection cur={cur} alertsFull={alertsFull} onAddAlert={onAddAlert} />

      <section id="features" className="landing-section">
        <p className="eyebrow">Features</p>
        <h2 className="section-title">
          Everything about a wallet, on one page
        </h2>
        <div className="features">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                aria-hidden="true"
              >
                <path
                  d={f.icon}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="landing-section">
        <p className="eyebrow">How it works</p>
        <h2 className="section-title">Three steps, no account</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <span className="step-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
