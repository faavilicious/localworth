// Server-side settings, read from environment variables.
// Never import this file from a client component: it holds the API key.

export type CoinGeckoPlan = "pro" | "demo";

export function getConfig() {
  const plan: CoinGeckoPlan =
    (process.env.COINGECKO_API_PLAN || "pro").toLowerCase() === "demo" ? "demo" : "pro";
  return {
    apiKey: process.env.COINGECKO_API_KEY || "",
    plan,
    // Paid plans (Analyst and up) use pro-api; the free Demo key uses api.coingecko.com.
    baseUrl:
      plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3",
    keyHeader: plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
    // How many token addresses CoinGecko accepts in one call on this plan.
    priceBatch: plan === "pro" ? 100 : 30,
    infoBatch: plan === "pro" ? 50 : 30,
    solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
    // LOCALWORTH_MOCK=1 serves built-in sample data, so the app runs with no key and no network.
    mock: process.env.LOCALWORTH_MOCK === "1",
  };
}
