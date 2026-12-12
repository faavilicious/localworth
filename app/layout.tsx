import type { Metadata, Viewport } from "next";
import "./globals.css";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "LocalWorth: your Solana wallet in your own money",
  description:
    "See what any Solana wallet is worth in your local currency, small long-tail tokens included. Data by Coingecko API.",
};

export const viewport: Viewport = { themeColor: "#07060b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
