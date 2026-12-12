import { NextResponse } from "next/server";
import { getFiatCurrencies } from "@/lib/coingecko";
import { errorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const list = await getFiatCurrencies();
    return NextResponse.json({ currencies: list.map(({ code, name, unit }) => ({ code, name, unit })) });
  } catch (e) {
    return errorResponse(e);
  }
}
