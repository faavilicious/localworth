# LocalWorth

**See what any Solana wallet is worth in your own money, small long-tail tokens included.**

Most wallet apps show balances in US dollars and leave new or little-known tokens blank. LocalWorth reads a Solana wallet, prices every token it can find with live on-chain data from the CoinGecko API, and shows the total in your local currency: naira, rupees, pesos, shillings, euros or any of about 80 others.

Built for the Long Tail hackathon (CoinGecko API x Superteam), Consumer Apps track.

## What it does

- **Any wallet:** paste a Solana address, or connect Phantom or Solflare. Connecting only reads your public address; nothing is ever signed or sent.
- **Your currency:** pick from about 80 world currencies. It guesses yours from your browser and remembers your choice.
- **Long-tail tokens:** prices small and new tokens from on-chain trading, not just big listed coins, and marks them with a "long tail" badge.
- **Honest totals:** tokens that barely trade (too little money in their trading pools, or no trades for 30 days) are listed under "Hard to sell" and left out of the total, so a wallet full of dead airdrops doesn't look like a fortune. Leftovers worth under one US cent are hidden.
- **Today's change:** shows how much the wallet gained or lost in the last 24 hours, in your money.
- **7-day chart:** the wallet's value over the past week (today's balances of its 8 biggest tokens, at each day's closing price).
- **Risk check:** small tokens get a warning badge when something looks off, such as a new trading pool, money that can be frozen or not sold, a few wallets holding most of the supply, or very little money in the pool. Low trading alone gets no badge. It's a warning to look closer, not advice.
- **In plain words:** a short summary of the wallet (total, today's change, biggest holding, the week, risky tokens) written from the numbers on the page. With an optional Anthropic API key, Claude rewords it more naturally; without one, the free built-in summary shows.
- **Price alerts in your money:** tap the bell next to a token, pick above or below and a price in your currency. LocalWorth checks every minute while it's open in a tab and shows a browser notification when the price gets there. Alerts are saved only in your browser, with no account.
- **Share card for X:** a picture of the wallet's value in your currency, with its biggest holdings and the LocalWorth logo. Post it on X, download it, or copy the link; a shared link shows the card as its preview.
- **Several wallets together:** paste up to 5 addresses separated by commas and see them added up as one, token by token.
- **Watchlist without a wallet:** search any Solana token by name (or paste its address) and follow its price and 24h change in your own currency. Saved only in your browser, with a price alert one tap away. Uses CoinGecko on-chain pool search (`/onchain/search/pools`) plus on-chain prices.
- **Light or dark:** purple and black by default, with a light mode switch in the corner. The choice is remembered in your browser.
- **Shareable links:** the page address holds the wallet and currency, e.g. `/?address=...&currency=ngn`.

Every screen that shows CoinGecko data carries the credit **"Data by Coingecko API"**.

## How it uses Solana

The server reads the wallet directly from the Solana blockchain with Solana's JSON-RPC:

- `getBalance` for the SOL balance
- `getTokenAccountsByOwner` for every SPL token and Token-2022 token the wallet holds

Empty accounts and NFTs are skipped. Native SOL is priced as wrapped SOL.

## How it uses the CoinGecko API

CoinGecko data is the heart of the app. All calls run on the server, so the API key never reaches the browser.

| What | Endpoint |
|---|---|
| Live USD price and 24h change for any Solana token address, including long-tail tokens | `GET /onchain/simple/networks/solana/token_price/{addresses}` |
| Token names, symbols, logos, CoinGecko listing and top trading pool | `GET /onchain/networks/solana/tokens/multi/{addresses}` |
| About 80 world currencies (rates against BTC, turned into rates per US dollar) | `GET /exchange_rates` |
| Pool age, 24h price change and buys and sells for the risk check | `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` |
| Safety facts for small tokens: holders, how much the top 10 wallets hold, freeze and mint rights, can't-sell flags, CoinGecko's trust score | `GET /onchain/networks/solana/tokens/{address}/info` |
| Daily closing prices for the 7-day chart | `GET /onchain/networks/solana/tokens/{address}/ohlcv/day` (falls back to the token's top pool: `GET /onchain/networks/solana/pools/{pool}/ohlcv/day`) |

The price call also asks for each token's pool liquidity (`include_total_reserve_in_usd`), 24h volume and last trade time, which is how LocalWorth spots tokens that are hard to sell.

A token counts as "long tail" when CoinGecko knows it only from on-chain trading (no main CoinGecko listing) or its market value is under $10 million.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local
# open .env.local and put your CoinGecko API key in COINGECKO_API_KEY
npm run dev
```

Then open http://localhost:3000.

To try it with no key and no internet, use the built-in **sample data** (made-up prices, clearly labelled on screen):

```bash
LOCALWORTH_MOCK=1 npm run dev
```

and open http://localhost:3000/?address=LocaLWorthSampLeWaLLet1111111111111111111111&currency=ngn

Run the tests with `npm test`.

## Settings (environment variables)

| Name | What it's for |
|---|---|
| `COINGECKO_API_KEY` | Your CoinGecko API key. Required. **Never commit it.** |
| `COINGECKO_API_PLAN` | `pro` for Analyst, Lite or Pro keys (uses `pro-api.coingecko.com` and the `x-cg-pro-api-key` header). `demo` for a free Demo key (uses `api.coingecko.com` and `x-cg-demo-api-key`). Default `pro`. |
| `SOLANA_RPC_URL` | Optional. Defaults to Solana's free public RPC, which is rate-limited. A free key from an RPC provider makes it more reliable. |
| `ANTHROPIC_API_KEY` | Optional. Lets Claude reword the "In plain words" summary. Anthropic bills this use. Leave it out to use the free built-in summary. |
| `LOCALWORTH_MOCK` | Optional. `1` serves sample data for testing. |

`.env` and `.env.local` are in `.gitignore`, so your key stays out of the repository.

## Put it online (Vercel, free)

1. Sign in at vercel.com with your GitHub account and choose **Add New → Project**.
2. Import the `localworth` repository.
3. Under **Environment Variables**, add `COINGECKO_API_KEY` (your key) and `COINGECKO_API_PLAN` (`pro`).
4. Press **Deploy**. Vercel gives you a public link to share and to use in the demo video.

## Tech

Next.js (App Router) and TypeScript, with one optional runtime library (the Anthropic SDK, used only for the reworded summary). The chart is plain SVG. API routes:

- `GET /api/portfolio?address=...&currency=ngn`
- `GET /api/history?currency=ngn&days=7&tokens=MINT:AMOUNT[:POOL],...`
- `GET /api/currencies`
- `GET /api/card?address=...&currency=ngn` (the 1200x630 share picture)
- `GET /api/prices?currency=ngn&mints=MINT,MINT` (current prices for price alerts)
- `GET /api/summary?address=...&currency=ngn` (only when `ANTHROPIC_API_KEY` is set)

Not financial advice.
