"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHAIN_ID, DEPLOYED, TELEGRAM_URL, X_URL, X_URL_KO, X_URL_ZH } from "@/lib/config";
import { LANGS, type Lang } from "@/lib/dict";
import { pct, short, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";
import { UNIT_ORDER, UNITS, type UnitId } from "@/lib/units";
import { useWallet } from "@/lib/wallet";

export function Logo({ size = 28 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" width={size} height={size} alt="" aria-hidden />;
}

export function ConnectButton({ big }: { big?: boolean }) {
  const t = useT();
  const { address, chainId, hasWallet, connect, switchToInk } = useWallet();
  const size = big ? "" : "!px-4 !py-2 text-sm";
  if (!hasWallet)
    return (
      <span className={`btn btn-ghost ${size} cursor-default opacity-70`} title={t("wallet.none")}>
        {t("wallet.connect")}
      </span>
    );
  if (!address)
    return (
      <button className={`btn btn-gold ${size}`} onClick={() => connect().catch(() => {})}>
        {t("wallet.connect")}
      </button>
    );
  if (chainId !== CHAIN_ID)
    return (
      <button className={`btn btn-ghost ${size} text-gold`} onClick={() => switchToInk().catch(() => {})}>
        {t("wallet.wrong")}
      </button>
    );
  return (
    <span className="btn btn-ghost num !px-4 !py-2 text-sm">
      <span className="h-2 w-2 rounded-full bg-good" />
      {short(address)}
    </span>
  );
}

/** One small menu for language and weight unit. */
export function PrefsMenu() {
  const { lang, setLang, unit, setUnit } = usePrefs();
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = LANGS.find((l) => l.id === lang)!;
  const unitLabel = (u: UnitId) => UNITS[u].label[lang] ?? UNITS[u].label.en;
  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ghost !px-3 !py-2 text-sm" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
        </svg>
        <span className="hidden sm:inline">{current.label}</span>
        <span className="hidden text-mute sm:inline">·</span>
        <span>{unitLabel(unit)}</span>
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 mt-2 grid w-72 grid-cols-2 gap-4 !bg-ink-2 p-4 text-sm">
          <div>
            <div className="eyebrow mb-2">Language</div>
            {LANGS.map((l) => (
              <button
                key={l.id}
                role="menuitemradio"
                aria-checked={lang === l.id}
                onClick={() => setLang(l.id as Lang)}
                className={`block w-full rounded-lg px-2 py-1.5 text-left ${lang === l.id ? "bg-gold/15 text-gold" : "text-mute hover:text-paper"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div>
            <div className="eyebrow mb-2">{t("unit")}</div>
            {UNIT_ORDER.map((u) => (
              <button
                key={u}
                role="menuitemradio"
                aria-checked={unit === u}
                onClick={() => setUnit(u)}
                className={`block w-full rounded-lg px-2 py-1.5 text-left ${unit === u ? "bg-gold/15 text-gold" : "text-mute hover:text-paper"}`}
              >
                {unitLabel(u)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function useLinks() {
  const t = useT();
  return [
    { href: "/app", label: t("nav.app") },
    { href: "/reserves", label: t("nav.reserves") },
    { href: "/points", label: t("nav.points") },
    { href: "/claim", label: t("nav.claim") },
    { href: "/sale", label: t("nav.sale") },
  ];
}

/** Live numbers under the header, on every page. */
function Ticker() {
  const t = useT();
  const locale = useLocale();
  const { live } = useLive();
  if (!DEPLOYED || !live) return null;
  const items: [string, React.ReactNode][] = [
    ["XAU", usd(live.goldUsd, locale)],
    [t("live.reserves"), <Gold key="r" oz={live.held} digits={2} />],
    [t("live.ratio"), <span key="q" className={live.ratioBps >= 10_000 ? "text-good" : "text-bad"}>{pct(live.ratioBps)}</span>],
    [t("live.tvl"), usd(live.supply * live.goldUsd, locale)],
  ];
  return (
    <div className="border-b border-white/5 bg-black/20">
      <div className="mx-auto flex max-w-6xl items-center gap-6 overflow-x-auto px-4 py-2 text-xs whitespace-nowrap">
        <span className="flex items-center gap-2 text-good">
          <span className="live-dot" /> Live · Ink
        </span>
        {items.map(([k, v]) => (
          <span key={k} className="flex items-center gap-2">
            <span className="text-mute">{k}</span>
            <span className="num text-paper">{v}</span>
          </span>
        ))}
        <span className="num ml-auto hidden text-mute sm:inline">#{live.block.toString()}</span>
      </div>
    </div>
  );
}

export function Header() {
  const path = usePathname();
  const links = useLinks();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-30 transition-colors ${scrolled ? "bg-ink/85 backdrop-blur-xl" : "bg-transparent"}`}>
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3.5">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo size={30} />
          <span className="font-display text-2xl">Lustre</span>
        </Link>
        <nav className="mx-auto hidden items-center gap-1 rounded-full border border-white/7 bg-white/[0.02] p-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-4 py-1.5 text-sm transition-colors ${path === l.href ? "bg-white/8 text-gold" : "text-mute hover:text-paper"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <PrefsMenu />
          <ConnectButton />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 lg:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm ${path === l.href ? "bg-white/8 text-gold" : "text-mute"}`}>
            {l.label}
          </Link>
        ))}
      </nav>
      <Ticker />
    </header>
  );
}

export function Footer() {
  const t = useT();
  const { lang } = usePrefs();
  const links = useLinks();
  const x = lang.startsWith("zh") && X_URL_ZH ? X_URL_ZH : lang === "ko" && X_URL_KO ? X_URL_KO : X_URL;
  return (
    <footer className="mt-28 border-t border-white/6">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 text-sm md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Logo size={26} />
            <span className="font-display text-xl">Lustre</span>
          </div>
          <p className="max-w-md leading-relaxed text-mute">{t("footer.disclaimer")}</p>
        </div>
        <div className="space-y-2">
          <div className="eyebrow mb-3">Lustre</div>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="block text-mute hover:text-paper">
              {l.label}
            </Link>
          ))}
        </div>
        <div className="space-y-2">
          <div className="eyebrow mb-3">Community</div>
          <a href={x} target="_blank" rel="noreferrer" className="block text-mute hover:text-paper">
            X
          </a>
          {TELEGRAM_URL && (
            <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="block text-mute hover:text-paper">
              Telegram
            </a>
          )}
          <Link href="/terms" className="block text-mute hover:text-paper">
            {t("nav.terms")}
          </Link>
        </div>
      </div>
      <div className="border-t border-white/5 py-5 text-center text-xs text-mute">© Lustre · Gold on Ink</div>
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
      <span className="text-[0.65em] font-normal text-mute">{u.label[lang] ?? u.label.en}</span>
    </span>
  );
}

/** Code-drawn gold bar (no images). */
export function GoldBar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 260" className={className} role="img" aria-label="1 oz gold bar">
      <defs>
        <linearGradient id="gb-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4cf" />
          <stop offset=".45" stopColor="#f0c862" />
          <stop offset="1" stopColor="#c48d2c" />
        </linearGradient>
        <linearGradient id="gb-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9b64c" />
          <stop offset="1" stopColor="#8f6118" />
        </linearGradient>
        <linearGradient id="gb-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a8771f" />
          <stop offset="1" stopColor="#6e4a12" />
        </linearGradient>
        <linearGradient id="gb-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".65" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="gb-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#e6b84f" stopOpacity=".45" />
          <stop offset="1" stopColor="#e6b84f" stopOpacity="0" />
        </radialGradient>
        <clipPath id="gb-clip">
          <path d="M92 70 L318 70 L362 150 L48 150 Z" />
        </clipPath>
      </defs>
      <ellipse cx="210" cy="215" rx="190" ry="34" fill="url(#gb-glow)" />
      {/* front face */}
      <path d="M48 150 L362 150 L362 196 L48 196 Z" fill="url(#gb-front)" />
      {/* right side */}
      <path d="M362 150 L318 70 L318 104 L362 196 Z" fill="url(#gb-side)" opacity=".9" />
      {/* top face */}
      <path d="M92 70 L318 70 L362 150 L48 150 Z" fill="url(#gb-top)" />
      <g clipPath="url(#gb-clip)">
        <rect x="-60" y="60" width="70" height="100" fill="url(#gb-shine)" transform="skewX(-28)">
          <animate attributeName="x" values="-60;520" dur="5s" repeatCount="indefinite" />
        </rect>
      </g>
      {/* engraving */}
      <path d="M122 84 L290 84 L320 136 L92 136 Z" fill="none" stroke="#9c6c1c" strokeOpacity=".45" strokeWidth="1.5" />
      <text x="206" y="108" textAnchor="middle" fontFamily="Fraunces Variable, Georgia, serif" fontSize="22" fill="#7a5315" fillOpacity=".8" letterSpacing="6">
        LUSTRE
      </text>
      <text x="206" y="128" textAnchor="middle" fontFamily="Inter Variable, sans-serif" fontSize="10" fill="#7a5315" fillOpacity=".75" letterSpacing="3">
        FINE GOLD · 999.9 · 1 OZ
      </text>
      <path d="M48 150 L362 150" stroke="#fff3c4" strokeOpacity=".6" />
    </svg>
  );
}
