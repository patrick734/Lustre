"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { EASE, Press } from "@/components/motion";
import { CHAIN_ID, DOCS_URL, TELEGRAM_URL, X_URL, X_URL_KO, X_URL_ZH } from "@/lib/config";
import { LANGS, type Key, type Lang } from "@/lib/dict";
import { short } from "@/lib/format";
import { usePrefs, useT } from "@/lib/prefs";
import { UNIT_ORDER, UNITS, type UnitId } from "@/lib/units";
import { useWallet } from "@/lib/wallet";

/** Lustre mark: a gold diamond in a diamond outline. Drawn in code. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lustre-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1c2" />
          <stop offset=".5" stopColor="#e6b84f" />
          <stop offset="1" stopColor="#a8761f" />
        </linearGradient>
      </defs>
      <path d="M32 5 59 32 32 59 5 32Z" fill="none" stroke="url(#lustre-mark)" strokeWidth="4.5" strokeLinejoin="round" />
      <path d="M32 17 47 32 32 47 17 32Z" fill="url(#lustre-mark)" />
      <path d="M32 17 47 32H32Z" fill="#fff" fillOpacity=".38" />
      <path d="M17 32H32V47Z" fill="#000" fillOpacity=".18" />
    </svg>
  );
}

export function Wordmark({ size = 30, sub }: { size?: number; sub?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <Logo size={size} />
      <span className="leading-none">
        <span className="font-display block text-[1.6rem] tracking-[-0.01em]">Lustre</span>
        {sub && <span className="mt-1 block text-[0.6rem] tracking-[0.28em] text-mute uppercase">{sub}</span>}
      </span>
    </span>
  );
}

export function ConnectButton({ big, outline }: { big?: boolean; outline?: boolean }) {
  const t = useT();
  const { address, chainId, hasWallet, connect, switchToInk } = useWallet();
  const size = big ? "!py-4" : "!px-5 !py-2.5 text-sm";
  if (!hasWallet)
    return (
      <span className={`btn btn-ghost ${size} cursor-default opacity-70`} title={t("wallet.none")}>
        {t("wallet.connect")}
      </span>
    );
  if (!address)
    return (
      <Press className={`btn ${outline ? "btn-outline" : "btn-gold"} ${size}`} onClick={() => connect().catch(() => {})}>
        {t("wallet.connect")}
      </Press>
    );
  if (chainId !== CHAIN_ID)
    return (
      <Press className={`btn btn-ghost ${size} text-gold`} onClick={() => switchToInk().catch(() => {})}>
        {t("wallet.wrong")}
      </Press>
    );
  return (
    <span className="btn btn-ghost num !px-4 !py-2.5 text-sm">
      <span className="h-2 w-2 rounded-full bg-good" />
      {short(address)}
    </span>
  );
}

export function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", esc);
    };
  }, [open, close]);
  return ref;
}

/** Small dropdown panel that fades and rises in. */
export function Dropdown({ open, children, className = "" }: { open: boolean; children: React.ReactNode; className?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="menu"
          className={`card absolute z-40 mt-2 !bg-ink-2 p-2 ${className}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.25, ease: EASE }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One small menu for language and weight unit. */
export function PrefsMenu({ up }: { up?: boolean }) {
  const { lang, setLang, unit, setUnit } = usePrefs();
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  const current = LANGS.find((l) => l.id === lang)!;
  const unitLabel = (u: UnitId) => UNITS[u].label[lang] ?? UNITS[u].label.en;
  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ghost !px-3 !py-2.5 text-sm" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
        </svg>
        <span className="hidden sm:inline">{current.label}</span>
        <span className="hidden text-mute sm:inline">·</span>
        <span>{unitLabel(unit)}</span>
      </button>
      <Dropdown open={open} className={`right-0 grid w-72 grid-cols-2 gap-4 !p-4 text-sm ${up ? "bottom-full mb-2" : ""}`}>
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
      </Dropdown>
    </div>
  );
}

type NavItem = { href: string; k: Key; d?: Key };
const PROTOCOL: NavItem[] = [
  { href: "/app/mint", k: "nav.lgold", d: "nav.lgold.d" },
  { href: "/reserves", k: "nav.reserves", d: "nav.reserves.d" },
  { href: "/lstr", k: "nav.lstr", d: "nav.lstr.d" },
];
const YIELD: NavItem[] = [
  { href: "/app/earn", k: "nav.earn", d: "nav.earn.d" },
  { href: "/app/stake", k: "nav.stake", d: "nav.stake.d" },
  { href: "/points", k: "nav.points", d: "nav.points.d" },
];

function NavMenu({ k, items }: { k: Key; items: NavItem[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className="flex items-center gap-1.5 px-3 py-2 text-[0.95rem] text-paper/85 hover:text-paper" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t(k)} <Icon name="chevron" size={15} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <Dropdown open={open} className="left-1/2 w-72 -translate-x-1/2">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className="block rounded-xl px-3 py-2.5 hover:bg-white/5" onClick={() => setOpen(false)}>
            <div className="text-sm font-medium">{t(i.k)}</div>
            {i.d && <div className="mt-0.5 text-xs text-mute">{t(i.d)}</div>}
          </Link>
        ))}
      </Dropdown>
    </div>
  );
}

export function SiteHeader() {
  const t = useT();
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const path = usePathname();
  useEffect(() => setMobile(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-30 transition-colors duration-300 ${scrolled || mobile ? "bg-ink/85 backdrop-blur-xl" : ""}`}>
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-4">
        <Link href="/" aria-label="Lustre">
          <Wordmark />
        </Link>
        <nav className="mx-auto hidden items-center gap-2 lg:flex">
          <NavMenu k="nav.protocol" items={PROTOCOL} />
          <NavMenu k="nav.yield" items={YIELD} />
          <Link href="/reserves" className="px-3 py-2 text-[0.95rem] text-paper/85 hover:text-paper">
            {t("nav.reserves")}
          </Link>
          {DOCS_URL && (
            <a href={DOCS_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 px-3 py-2 text-[0.95rem] text-paper/85 hover:text-paper">
              {t("nav.docs")} <Icon name="external" size={15} />
            </a>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <div className="hidden sm:block">
            <PrefsMenu />
          </div>
          <Link href="/app" className="btn btn-outline !px-5 !py-2.5 text-sm">
            {t("hero.enter")}
          </Link>
          <button className="btn btn-ghost !p-2.5 lg:hidden" aria-label="menu" aria-expanded={mobile} onClick={() => setMobile((m) => !m)}>
            <Icon name={mobile ? "close" : "menu"} />
          </button>
        </div>
      </div>
      <AnimatePresence>
        {mobile && (
          <motion.nav
            className="border-t border-white/6 px-4 pb-5 lg:hidden"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {[...PROTOCOL, ...YIELD].map((i) => (
              <Link key={i.href} href={i.href} className="block border-b border-white/5 py-3 text-paper/90">
                {t(i.k)}
              </Link>
            ))}
            <div className="pt-4">
              <PrefsMenu />
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function SiteFooter() {
  const t = useT();
  const { lang } = usePrefs();
  const x = lang.startsWith("zh") && X_URL_ZH ? X_URL_ZH : lang === "ko" && X_URL_KO ? X_URL_KO : X_URL;
  const cols: { k: Key; items: NavItem[] }[] = [
    { k: "nav.protocol", items: PROTOCOL },
    { k: "nav.yield", items: YIELD },
  ];
  return (
    <footer className="relative mt-28 border-t border-white/6">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 text-sm md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Wordmark size={26} />
          <p className="max-w-md leading-relaxed text-mute">{t("footer.disclaimer")}</p>
        </div>
        {cols.map((c) => (
          <div key={c.k} className="space-y-2">
            <div className="eyebrow mb-3">{t(c.k)}</div>
            {c.items.map((l) => (
              <Link key={l.href} href={l.href} className="block text-mute hover:text-paper">
                {t(l.k)}
              </Link>
            ))}
          </div>
        ))}
        <div className="space-y-2">
          <div className="eyebrow mb-3">{t("nav.community")}</div>
          <a href={x} target="_blank" rel="noreferrer" className="block text-mute hover:text-paper">
            X
          </a>
          {TELEGRAM_URL && (
            <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="block text-mute hover:text-paper">
              Telegram
            </a>
          )}
          {DOCS_URL && (
            <a href={DOCS_URL} target="_blank" rel="noreferrer" className="block text-mute hover:text-paper">
              {t("nav.docs")}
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
      <span className="text-[0.62em] font-normal text-mute">{u.label[lang] ?? u.label.en}</span>
    </span>
  );
}

/** Ounces → the visitor's unit, for count-up numbers. */
export function useGoldUnit() {
  const { unit, lang } = usePrefs();
  const u = UNITS[unit];
  return { factor: 31.1034768 / u.grams, label: u.label[lang] ?? u.label.en, digits: u.digits };
}

/** Code-drawn gold bar (no images). */
export function GoldBar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 260" className={className} role="img" aria-label="gold bar">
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
        <clipPath id="gb-clip">
          <path d="M92 70 L318 70 L362 150 L48 150 Z" />
        </clipPath>
      </defs>
      <path d="M48 150 L362 150 L362 196 L48 196 Z" fill="url(#gb-front)" />
      <path d="M362 150 L318 70 L318 104 L362 196 Z" fill="url(#gb-side)" opacity=".9" />
      <path d="M92 70 L318 70 L362 150 L48 150 Z" fill="url(#gb-top)" />
      <g clipPath="url(#gb-clip)">
        <rect x="-60" y="60" width="70" height="100" fill="url(#gb-shine)" transform="skewX(-28)">
          <animate attributeName="x" values="-60;520" dur="6s" repeatCount="indefinite" />
        </rect>
      </g>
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

/** Round gold coin with the Lustre mark, for the "you receive" side. */
export function Coin({ size = 64 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: "radial-gradient(circle at 30% 25%, #fff1c2, #e6b84f 45%, #9a6a1c 100%)",
        boxShadow: "inset 0 0 0 3px rgba(255,241,194,.35), 0 10px 30px -12px rgba(230,184,79,.6)",
      }}
    >
      <span className="opacity-75 mix-blend-multiply">
        <Logo size={size * 0.5} />
      </span>
    </span>
  );
}
