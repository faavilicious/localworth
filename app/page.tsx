import { Suspense } from "react";
import type { Metadata } from "next";
import LocalWorth from "@/components/LocalWorth";
import { isSolanaAddress } from "@/lib/valuation";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// When a wallet link is shared, X and other apps show the wallet's value card as the preview.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const address = typeof sp.address === "string" ? sp.address.trim() : "";
  const currency = typeof sp.currency === "string" ? sp.currency.toLowerCase() : "usd";
  if (!isSolanaAddress(address) || !/^[a-z]{3,4}$/.test(currency)) return {};
  const image = `/api/card?address=${address}&currency=${currency}`;
  const title = "What this Solana wallet is worth, in local money";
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
