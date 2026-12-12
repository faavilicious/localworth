import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LocalWorth: your Solana wallet in your own money",
  description:
    "See what any Solana wallet is worth in your local currency, small long-tail tokens included. Data by Coingecko API.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
