// "People also ask": short answers to common questions, each one opens on tap.
// Keep every answer true to what the app really does.
const FAQS: { q: string; a: string }[] = [
  {
    q: "What is LocalWorth?",
    a: "LocalWorth shows what any Solana wallet is worth in your own money, from big coins to tiny new tokens. It also warns you when a small token looks risky.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "It's free, and there's no sign-up, email or fee. Open the page and paste a wallet address.",
  },
  {
    q: "Is my wallet safe?",
    a: "Yes. LocalWorth only reads public wallet addresses. It never asks for your seed phrase or private key, and it can't move or spend anything. If you connect a wallet, it only reads the address and never asks you to sign. If any site asks for your seed phrase, close it.",
  },
  {
    q: "Which currencies can I use?",
    a: "About 80, including naira, rupees, pesos, shillings and euros. LocalWorth guesses yours from your browser, and you can change it any time.",
  },
  {
    q: "Where do the prices come from?",
    a: "From the CoinGecko API. Small tokens are priced from live trading on Solana exchanges, through CoinGecko's on-chain data. Prices refresh about every minute and exchange rates about every 10 minutes. Wallet balances are read straight from the Solana blockchain.",
  },
  {
    q: "What does the risk badge mean?",
    a: "It shows up when a small token has warning signs, like a brand-new pool, very little money in its pools, a few wallets holding most of it, or a creator who can still freeze it or make more of it. Tap the badge to see the reasons. It's a reason to look closer, not financial advice.",
  },
  {
    q: "What does “possible copy” mean?",
    a: "Another token uses the same name or symbol, often a bigger, better-known one. Copies are common on Solana, so check the token's address before you buy.",
  },
  {
    q: "What is “hard to sell”?",
    a: "Some tokens have a price but almost nobody trades them, so you likely couldn't sell them for that much. LocalWorth leaves them out of your total and lists them on their own.",
  },
  {
    q: "How do price alerts work?",
    a: "Pick a price in your currency. While LocalWorth is open in a browser tab, it checks about every minute and sends a browser notification when the token gets there. Alerts are saved only in that browser, so they don't follow you to another phone or computer.",
  },
  {
    q: "Why do USDC and USDT move in my currency?",
    a: "They stay close to one US dollar. When your currency gets stronger or weaker against the dollar, their value in your money moves with it.",
  },
  {
    q: "What does sharing show?",
    a: "A shared link shows the wallet's full address, and the picture shows its value with a shortened address. Anyone with an address can look up its balance on Solana, so share only if you're happy with that.",
  },
];

export default function Faq() {
  return (
    <section id="faq" className="landing-section">
      <p className="eyebrow">Questions</p>
      <h2 className="section-title">People also ask</h2>
      <div className="faq">
        {FAQS.map((f) => (
          <details key={f.q} className="faq-item">
            <summary>
              <span>{f.q}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
