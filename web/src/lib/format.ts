import { formatUnits } from "viem";

export function toNum(v: bigint, decimals: number): number {
  return Number(formatUnits(v, decimals));
}

export function fmt(n: number, digits = 2, locale = "en-US"): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtCompact(n: number, locale = "en-US"): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 2 });
}

export function usd(n: number, locale = "en-US"): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(locale, { style: "currency", currency: "USD", maximumFractionDigits: n >= 1000 ? 0 : 2 });
}

export function pct(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

export function short(a: string): string {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/** Spot price from a concentrated-liquidity pool's sqrtPriceX96: token1 per token0, in whole units. */
export function priceFromSqrt(sqrtPriceX96: bigint, dec0: number, dec1: number): number {
  const q = Number(sqrtPriceX96) / 2 ** 96;
  return q * q * 10 ** (dec0 - dec1);
}

export function ago(seconds: number, lang: string): string {
  const s = Math.max(0, Math.round(seconds));
  const unit = s < 60 ? ["second", s] : s < 3600 ? ["minute", Math.round(s / 60)] : s < 86400 ? ["hour", Math.round(s / 3600)] : ["day", Math.round(s / 86400)];
  try {
    return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-(unit[1] as number), unit[0] as Intl.RelativeTimeFormatUnit);
  } catch {
    return `${unit[1]} ${unit[0]}s ago`;
  }
}
