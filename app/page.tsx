import { Suspense } from "react";
import type { Metadata } from "next";
import LocalWorth from "@/components/LocalWorth";
import { parseWallets } from "@/lib/wallets";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// When a wallet link is shared, X and other apps show the wallet's value card as the preview.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const wallets = parseWallets(typeof sp.address === "string" ? sp.address : "");
  const currency = typeof sp.currency === "string" ? sp.currency.toLowerCase() : "usd";
  if (!wallets || !/^[a-z]{3,4}$/.test(currency)) return {};
  const image = `/api/card?address=${encodeURIComponent(wallets.join(","))}&currency=${currency}`;
  const title = wallets.length > 1 ? "What these Solana wallets are worth, in local money" : "What this Solana wallet is worth, in local money";
  return {
    openGraph: { title, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default function Page() {
  return (
    <Suspense>
      <LocalWorth />
    </Suspense>
  );
}
