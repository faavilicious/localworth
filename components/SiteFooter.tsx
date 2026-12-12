import Logo from "./Logo";
import { GITHUB_URL } from "./TopNav";

export default function SiteFooter({ onJump }: { onJump: (id: string) => void }) {
  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onJump(id);
  };
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <p className="footer-logo">
            <Logo size={28} />
            <span className="word">
              Local<span>Worth</span>
            </span>
          </p>
          <p className="muted small">
            Any Solana wallet, valued in your own money. Small long-tail tokens included, with a warning when one looks
            risky.
          </p>
        </div>
        <div>
          <p className="footer-head">LocalWorth</p>
          <a href="#market" onClick={go("market")}>Market</a>
          <a href="#how" onClick={go("how")}>How it works</a>
          <a href="#features" onClick={go("features")}>Features</a>
          <a href="#watchlist" onClick={go("watchlist")}>Watchlist</a>
          <a href="#faq" onClick={go("faq")}>Questions</a>
        </div>
        <div>
          <p className="footer-head">Built with</p>
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>
          <a href="https://solana.com" target="_blank" rel="noreferrer">Solana</a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer">Code on GitHub</a>
        </div>
      </div>
      <p className="footer-bottom">
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">Data by Coingecko API</a> · Wallet
        balances read from the Solana blockchain · Not financial advice · Made for the Long Tail hackathon by CoinGecko and
        Superteam
      </p>
    </footer>
  );
}
