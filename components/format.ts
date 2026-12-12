export function money(value: number | null | undefined, code: string, unit: string, opts: { small?: boolean } = {}) {
  if (value === null || value === undefined || !isFinite(value)) return "–";
  const abs = Math.abs(value);
  const fmt: Intl.NumberFormatOptions =
    opts.small && abs > 0 && abs < 1
      ? { maximumSignificantDigits: 4 }
      : { minimumFractionDigits: abs >= 1000 ? 0 : 2, maximumFractionDigits: abs >= 1000 ? 0 : 2 };
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: code.toUpperCase(), ...fmt }).format(value);
  } catch {
    return `${unit} ${new Intl.NumberFormat(undefined, fmt).format(value)}`;
  }
}

export function amount(n: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: n >= 1000 ? 0 : 4 }).format(n);
}

export function pct(n: number | null | undefined) {
  if (n === null || n === undefined || !isFinite(n)) return "–";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

// A sensible first guess at the visitor's currency, from their browser's region.
const REGION_CURRENCY: Record<string, string> = {
  NG: "ngn", IN: "inr", MX: "mxn", BR: "brl", KE: "kes", GH: "ghs", ZA: "zar", PH: "php", JP: "jpy",
  GB: "gbp", CA: "cad", AU: "aud", NZ: "nzd", CN: "cny", KR: "krw", ID: "idr", PK: "pkr", BD: "bdt",
  TR: "try", AR: "ars", CL: "clp", CO: "cop", PE: "pen", EG: "egp", AE: "aed", SA: "sar", VN: "vnd",
  TH: "thb", MY: "myr", SG: "sgd", UA: "uah", PL: "pln", CH: "chf", SE: "sek", NO: "nok", DK: "dkk",
  DE: "eur", FR: "eur", ES: "eur", IT: "eur", NL: "eur", PT: "eur", IE: "eur", BE: "eur", AT: "eur", FI: "eur", GR: "eur",
};
export function guessCurrency(): string {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const l of langs) {
      const region = new Intl.Locale(l).maximize().region;
      if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
    }
  } catch {}
  return "usd";
}
