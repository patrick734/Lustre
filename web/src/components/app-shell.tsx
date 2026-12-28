"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ConnectButton, Dropdown, PrefsMenu, useClickAway, Wordmark } from "@/components/chrome";
import { Icon } from "@/components/icons";
import { CountUp, EASE, ProgressLine } from "@/components/motion";
import { CHAIN_ID, DOCS_URL, explorerAddress } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { short, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";
import { useWallet } from "@/lib/wallet";

const NAV: { href: string; k: Key; icon: string }[] = [
  { href: "/app", k: "nav.dashboard", icon: "home" },
  { href: "/app/mint", k: "nav.mint", icon: "coins" },
  { href: "/app/earn", k: "nav.earn", icon: "sprout" },
  { href: "/app/stake", k: "nav.stake", icon: "star" },
  { href: "/reserves", k: "nav.reserves", icon: "shield" },
  { href: "/points", k: "nav.points", icon: "gift" },
  { href: "/claim", k: "nav.claim", icon: "download" },
  { href: "/lstr", k: "nav.lstr", icon: "diamond" },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const path = usePathname();
  const { live } = useLive();
  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <Link href="/" className="px-1 pt-1" onClick={onNavigate}>
        <Wordmark size={34} sub="Gold on Ink" />
      </Link>
      <nav className="flex flex-col gap-1">
        {NAV.map((n) => {
          const on = n.href === "/app" ? path === "/app" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              className={`relative flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-[0.95rem] transition-colors ${on ? "text-gold" : "text-paper/75 hover:bg-white/[0.03] hover:text-paper"}`}
            >
              {on && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-xl border border-gold/30 bg-gold/[0.07]"
                  transition={{ duration: 0.4, ease: EASE }}
                />
              )}
              <span className="relative">
                <Icon name={n.icon} size={21} />
              </span>
              <span className="relative">{t(n.k)}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto space-y-3">
        {DOCS_URL && (
          <a href={DOCS_URL} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm text-paper/75 hover:text-paper">
            <span className="flex items-center gap-3">
              <Icon name="docs" /> {t("nav.docs")}
            </span>
            <Icon name="external" size={16} />
          </a>
        )}
        <div className="rounded-2xl border border-white/7 bg-white/[0.02] p-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="live-dot" />
            Ink {CHAIN_ID === 57073 ? "Mainnet" : `#${CHAIN_ID}`}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-mute">
            <span>{t("shell.block")}</span>
            <span className="num">{live ? `#${live.block.toString()}` : "…"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoldPrice() {
  const t = useT();
  const locale = useLocale();
  const { live } = useLive();
  return (
    <div className="hidden items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.02] px-4 py-2 sm:flex">
      <Icon name="bars" size={26} className="text-gold" />
      <div className="leading-tight">
        <div className="text-xs text-mute">{t("shell.goldPrice")}</div>
        <div className="text-sm font-semibold">
          {live ? <CountUp value={live.goldUsd} format={(n) => usd(n, locale)} /> : "…"} <span className="font-normal text-mute">/ oz</span>
        </div>
      </div>
    </div>
  );
}

function WalletChip() {
  const t = useT();
  const { address, chainId } = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useClickAway(open, () => setOpen(false));
  if (!address || chainId !== CHAIN_ID) return <ConnectButton outline />;
  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.02] px-4 py-2 hover:border-gold/40" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="wallet" size={24} className="text-gold" />
        <div className="text-left leading-tight">
          <div className="num text-sm font-semibold">{short(address)}</div>
          <div className="text-xs text-mute">{t("shell.onInk")}</div>
        </div>
        <Icon name="chevron" size={16} className="text-mute" />
      </button>
      <Dropdown open={open} className="right-0 w-56 text-sm">
        <button
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/5"
          onClick={() => navigator.clipboard.writeText(address).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
        >
          <Icon name="copy" size={17} /> {copied ? t("contracts.copied") : t("shell.copy")}
        </button>
        <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/5">
          <Icon name="external" size={17} /> {t("shell.explorer")}
        </a>
      </Dropdown>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const path = usePathname();
  const { live } = useLive();
  useEffect(() => setDrawer(false), [path]);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 border-r border-white/6 bg-black/25 lg:block">
        <Sidebar />
      </aside>
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[280px] border-r border-white/8 bg-ink-2 lg:hidden"
              initial={{ x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <Sidebar onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-white/6 bg-ink/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 md:px-8">
            <button className="btn btn-ghost !p-2.5 lg:hidden" aria-label="menu" onClick={() => setDrawer(true)}>
              <Icon name="menu" />
            </button>
            <div className="ml-auto flex items-center gap-2.5">
              <GoldPrice />
              <div className="hidden md:block">
                <PrefsMenu />
              </div>
              <WalletChip />
            </div>
          </div>
          <ProgressLine active={!live} className="absolute inset-x-0 bottom-0" />
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  );
}
