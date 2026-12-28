"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CHAIN_ID, TELEGRAM_URL, X_URL, X_URL_KO, X_URL_ZH } from "@/lib/config";
import { LANGS, type Lang } from "@/lib/dict";
import { short } from "@/lib/format";
import { usePrefs, useT } from "@/lib/prefs";
import { UNIT_ORDER, UNITS, type UnitId } from "@/lib/units";
import { useWallet } from "@/lib/wallet";

export function Logo({ size = 28 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" width={size} height={size} alt="" aria-hidden />;
}

export function ConnectButton() {
  const t = useT();
  const { address, chainId, hasWallet, connect, switchToInk } = useWallet();
  if (!hasWallet)
    return (
      <span className="hidden text-xs text-mute sm:inline" title={t("wallet.none")}>
        {t("wallet.connect")}
      </span>
    );
  if (!address)
    return (
      <button className="btn btn-gold !py-2 text-sm" onClick={() => connect().catch(() => {})}>
        {t("wallet.connect")}
      </button>
    );
  if (chainId !== CHAIN_ID)
    return (
      <button className="btn btn-ghost !py-2 text-sm text-gold" onClick={() => switchToInk().catch(() => {})}>
        {t("wallet.wrong")}
      </button>
    );
  return <span className="num rounded-xl border border-line px-3 py-2 text-sm">{short(address)}</span>;
}

export function PrefsPickers() {
  const { lang, setLang, unit, setUnit } = usePrefs();
  const t = useT();
  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor="lang">
        Language
      </label>
      <select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="rounded-lg border border-line bg-ink-2 px-2 py-1.5 text-sm">
        {LANGS.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="unit">
        {t("unit")}
      </label>
      <select id="unit" value={unit} onChange={(e) => setUnit(e.target.value as UnitId)} className="rounded-lg border border-line bg-ink-2 px-2 py-1.5 text-sm" title={t("unit")}>
        {UNIT_ORDER.map((u) => (
          <option key={u} value={u}>
            {UNITS[u].label[lang] ?? UNITS[u].label.en}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Header() {
  const t = useT();
  const path = usePathname();
  const links = [
    { href: "/app", label: t("nav.app") },
    { href: "/reserves", label: t("nav.reserves") },
    { href: "/points", label: t("nav.points") },
    { href: "/claim", label: t("nav.claim") },
    { href: "/sale", label: t("nav.sale") },
    { href: "/risks", label: t("nav.risks") },
  ];
  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-ink/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-wide">
          <Logo />
          <span className="text-lg">Lustre</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`rounded-lg px-3 py-1.5 text-sm ${path === l.href ? "bg-ink-3 text-gold" : "text-mute hover:text-paper"}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <PrefsPickers />
          <ConnectButton />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`shrink-0 rounded-lg px-3 py-1 text-sm ${path === l.href ? "bg-ink-3 text-gold" : "text-mute"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  const t = useT();
  const { lang } = usePrefs();
  const x = lang.startsWith("zh") && X_URL_ZH ? X_URL_ZH : lang === "ko" && X_URL_KO ? X_URL_KO : X_URL;
  return (
    <footer className="mt-20 border-t border-line/60">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-mute md:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-paper">
            <Logo size={20} /> Lustre · Gold on Ink
          </div>
          <p className="max-w-2xl leading-relaxed">{t("footer.disclaimer")}</p>
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <a href={x} target="_blank" rel="noreferrer" className="hover:text-paper">
            X
          </a>
          {TELEGRAM_URL && (
            <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="hover:text-paper">
              Telegram
            </a>
          )}
          <Link href="/reserves" className="hover:text-paper">
            {t("nav.reserves")}
          </Link>
          <Link href="/risks" className="hover:text-paper">
            {t("nav.risks")}
          </Link>
          <Link href="/terms" className="hover:text-paper">
            {t("nav.terms")}
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** A gold amount in the visitor's chosen unit. */
export function Gold({ oz, className, digits }: { oz: number; className?: string; digits?: number }) {
  const { unit, lang } = usePrefs();
  const u = UNITS[unit];
  const v = (oz * 31.1034768) / u.grams;
  const locale = lang === "zh-Hans" ? "zh-CN" : lang === "zh-Hant" ? "zh-TW" : lang === "ko" ? "ko-KR" : "en-US";
  const d = digits ?? u.digits;
  return (
    <span className={`num ${className ?? ""}`}>
      {Number.isFinite(v) ? v.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d }) : "—"}{" "}
      <span className="text-[0.7em] font-normal text-mute">{u.label[lang] ?? u.label.en}</span>
    </span>
  );
}
