"use client";

import { formatUnits } from "viem";
import { ConnectButton } from "@/components/chrome";
import { Press, ProgressLine } from "@/components/motion";
import { explorerTx } from "@/lib/config";
import { fmt } from "@/lib/format";
import { useLocale, useT } from "@/lib/prefs";
import type { TxState } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

const TOKEN_DOT: Record<string, string> = {
  XAUt0: "linear-gradient(135deg,#f7dc8c,#c48d2c)",
  LGOLD: "linear-gradient(135deg,#fff1c2,#e6b84f)",
  stLGOLD: "linear-gradient(135deg,#e6b84f,#7b61ff)",
  LSTR: "linear-gradient(135deg,#f6e3a8,#8a6420)",
  ETH: "linear-gradient(135deg,#c9d1ff,#6272d8)",
  USDT0: "linear-gradient(135deg,#7fe3bf,#1f9e73)",
};

export function TokenDot({ symbol, size = 24 }: { symbol: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: TOKEN_DOT[symbol] ?? "#555" }} />;
}

export function TokenPill({ symbol }: { symbol: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-3 pl-1.5 text-sm font-semibold">
      <TokenDot symbol={symbol} />
      {symbol}
    </span>
  );
}

/** Token picker shaped like the pill. */
export function TokenSelect<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (v: T) => void }) {
  if (options.length < 2) return <TokenPill symbol={value} />;
  return (
    <label className="relative flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-8 pl-1.5 text-sm font-semibold hover:border-gold/40">
      <TokenDot symbol={value} />
      {value}
      <svg className="pointer-events-none absolute right-2.5" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
        <path d="m6 9 6 6 6-6" />
      </svg>
      <select className="absolute inset-0 cursor-pointer opacity-0" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label="token">
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The big amount box: label, number, MAX, token, and a line underneath. */
export function AmountField({
  label,
  value,
  onChange,
  balance,
  decimals,
  token,
  foot,
  readOnly,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  balance?: bigint;
  decimals: number;
  token: React.ReactNode;
  foot?: React.ReactNode;
  readOnly?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="field">
      <div className="mb-1.5 flex items-center justify-between text-[0.7rem] tracking-[0.14em] text-mute uppercase">
        <span>{label}</span>
        {balance !== undefined && (
          <span className="num tracking-normal normal-case">
            {t("f.balance")}: {fmt(Number(formatUnits(balance, decimals)), Math.min(decimals, 6), locale)}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <input
          className="num min-w-0 flex-1 font-display"
          inputMode="decimal"
          placeholder="0"
          value={value}
          readOnly={readOnly}
          tabIndex={readOnly ? -1 : undefined}
          onChange={(e) => onChange?.(e.target.value.replace(/[^0-9.,]/g, ""))}
          aria-label={label}
        />
        {balance !== undefined && onChange && !readOnly && (
          <button className="rounded-full border border-gold/30 px-2.5 py-1 text-xs text-gold hover:bg-gold/10" onClick={() => onChange(formatUnits(balance, decimals))}>
            {t("f.max")}
          </button>
        )}
        {token}
      </div>
      {foot && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">{foot}</div>}
    </div>
  );
}

export function LiveTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-1.5 w-1.5 rounded-full bg-gold" />
      {children}
    </span>
  );
}

export function Status({ s }: { s: TxState }) {
  const t = useT();
  if (!s.msg) return null;
  return (
    <p className={`text-sm ${s.ok === false ? "text-bad" : s.ok ? "text-good" : "text-mute"}`} role="status">
      {s.msg}{" "}
      {s.hash && (
        <a href={explorerTx(s.hash)} target="_blank" rel="noreferrer" className="text-gold underline">
          {t("tx.view")}
        </a>
      )}
    </p>
  );
}

/** Main action. Shows Connect when no wallet, and a thin gold line while a transaction is pending. */
export function Action({ disabled, busy, onClick, children, ghost }: { disabled?: boolean; busy?: boolean; onClick: () => void; children: React.ReactNode; ghost?: boolean }) {
  const { address } = useWallet();
  if (!address)
    return (
      <div className="grid [&>*]:w-full">
        <ConnectButton big />
      </div>
    );
  return (
    <div className="space-y-1.5">
      <Press className={`btn ${ghost ? "btn-ghost" : "btn-gold"} w-full !py-4 text-base tracking-[0.08em] uppercase`} disabled={disabled || busy} onClick={onClick}>
        {children}
      </Press>
      <ProgressLine active={!!busy} />
    </div>
  );
}

export function Line({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-mute">{k}</span>
      <span className="num text-right">{v}</span>
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, className = "" }: { value: T; options: { id: T; label: React.ReactNode }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`seg ${className}`} role="tablist">
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Stat tile from the mockups: label + icon on top, big number, small line under it. */
export function Stat({ label, icon, children, foot, className = "" }: { label: React.ReactNode; icon?: React.ReactNode; children: React.ReactNode; foot?: React.ReactNode; className?: string }) {
  return (
    <div className={`flex h-full flex-col gap-3 p-4 sm:p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] text-mute sm:text-sm">{label}</span>
        {icon && <span className="hidden sm:block">{icon}</span>}
      </div>
      <div className="num font-display text-[1.55rem] leading-none sm:text-3xl md:text-[2.1rem]">{children}</div>
      {foot && <div className="text-xs text-mute">{foot}</div>}
    </div>
  );
}
