"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { formatUnits } from "viem";
import { ConnectButton, useGoldUnit } from "@/components/chrome";
import { Icon, RingIcon } from "@/components/icons";
import { CountUp, EASE, HoverCard, Reveal, Skeleton, Stagger } from "@/components/motion";
import { Stat } from "@/components/ui";
import { useBalances } from "@/lib/balances";
import { ADDR, DEPLOYED, GOLD_DECIMALS, USDT_DECIMALS } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { ago, fmt, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";
import { stApy7d, toStakers7d, useHistory, useNow } from "@/lib/useHistory";
import { useWallet } from "@/lib/wallet";

const OLD_TABS: Record<string, string> = { mint: "/app/mint", redeem: "/app/mint?mode=redeem", buy: "/app/mint?pay=ETH", earn: "/app/earn", stake: "/app/stake" };

export function Dashboard() {
  const t = useT();
  const locale = useLocale();
  const { lang } = usePrefs();
  const router = useRouter();
  const params = useSearchParams();
  const { address } = useWallet();
  const { b } = useBalances();
  const { live } = useLive();
  const h = useHistory();
  const now = useNow(5000);
  const g = useGoldUnit();

  // links from the old single-page app (/app?tab=earn) keep working
  useEffect(() => {
    const to = OLD_TABS[params.get("tab") ?? ""];
    if (to) router.replace(to);
  }, [params, router]);

  if (!DEPLOYED) return <p className="card p-6 text-mute">{t("notDeployed")}</p>;

  const oz = (v: bigint | undefined) => Number(formatUnits(v ?? 0n, GOLD_DECIMALS));
  const wallet = oz(b?.lgold);
  const vault = oz(b?.stAssets);
  const raw = oz(b?.xaut);
  const gold = wallet + vault;
  const price = live?.goldUsd ?? NaN;
  const earnedGold = b?.earned.find((e) => e.token.toLowerCase() === ADDR.lgold?.toLowerCase())?.amount ?? 0n;
  const earnedUsdt = b?.earned.find((e) => e.token.toLowerCase() === ADDR.usdt0.toLowerCase())?.amount ?? 0n;
  const rewardsUsd = oz(earnedGold) * price + Number(formatUnits(earnedUsdt, USDT_DECIMALS));
  const apy = stApy7d(live, h, now);
  const toStakers = toStakers7d(h, ADDR.lgold, now);
  const ready = Boolean(address && b && live);

  const goldFmt = (n: number) => `${fmt(n * g.factor, Math.max(3, g.digits), locale)}`;

  return (
    <div className="space-y-6">
      <Reveal className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl md:text-[2.75rem]">{t("dash2.title")}</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-mute">
            {t("dash2.updated", { t: live ? ago((now - live.readAt) / 1000, lang) : "…" })} <span className="h-2 w-2 rounded-full bg-good" />
          </p>
        </div>
      </Reveal>

      {!address && (
        <Reveal className="card flex flex-col items-start justify-between gap-4 p-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <RingIcon name="wallet" size={48} />
            <div>
              <div className="font-display text-xl">{t("dash2.connectT")}</div>
              <div className="text-sm text-mute">{t("dash2.connectD")}</div>
            </div>
          </div>
          <ConnectButton />
        </Reveal>
      )}

      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <HoverCard>
          <Stat
            label={t("dash2.total")}
            icon={<RingIcon name="chart" />}
            foot={ready ? t("dash2.goldOnly") : " "}
          >
            {ready ? <CountUp value={gold * price} format={(n) => usd(n, locale)} /> : <Skeleton className="h-9 w-40" />}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("dash2.gold")} icon={<RingIcon name="bars" />} foot={ready ? `= ${usd(gold * price, locale)}` : " "}>
            {ready ? (
              <>
                <CountUp value={gold} format={goldFmt} /> <span className="text-[0.55em] text-mute">{g.label}</span>
              </>
            ) : (
              <Skeleton className="h-9 w-32" />
            )}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("dash2.inSt")} icon={<RingIcon name="shield" />} foot={ready ? t("dash2.ofHoldings", { p: fmt(gold > 0 ? (vault / gold) * 100 : 0, 1, locale) }) : " "}>
            {ready ? (
              <>
                <CountUp value={vault} format={goldFmt} /> <span className="text-[0.55em] text-mute">{g.label}</span>
              </>
            ) : (
              <Skeleton className="h-9 w-32" />
            )}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("dash2.rewards")} icon={<RingIcon name="sprout" />} foot={ready ? <span className="text-good">{t("dash2.fromStaking")}</span> : " "}>
            {ready ? <CountUp value={rewardsUsd} format={(n) => usd(n, locale)} /> : <Skeleton className="h-9 w-28" />}
          </Stat>
        </HoverCard>
      </Stagger>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Reveal className="card p-6">
          <h2 className="font-display text-2xl">{t("dash2.alloc")}</h2>
          <p className="text-sm text-mute">{t("dash2.allocSub")}</p>
          <Allocation
            parts={[
              { label: "LGOLD", v: wallet, c: "#e6b84f" },
              { label: "stLGOLD", v: vault, c: "#f6e3a8" },
              { label: "XAUt0", v: raw, c: "#4a4556" },
            ]}
            ready={ready}
            fmtV={(n) => `${goldFmt(n)} ${g.label}`}
          />
        </Reveal>
        <Reveal delay={0.06} className="card flex flex-col p-6">
          <h2 className="font-display text-2xl">{t("dash2.yield")}</h2>
          <div className="mt-6 text-sm text-mute">{t("dash2.stApy")}</div>
          <div className="font-display gold-text mt-1 text-6xl">{apy === null ? <Skeleton className="h-14 w-36" /> : <CountUp value={apy} format={(n) => `${fmt(n, 2, locale)}%`} />}</div>
          <div className="mt-6 space-y-3 border-t border-white/6 pt-5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-mute">{t("dash2.rate")}</span>
              <span className="num">{live ? `1 stLGOLD = ${fmt(live.stRate, 6, locale)} LGOLD` : "…"}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-mute">{t("dash2.toStakers")}</span>
              <span className="num">{toStakers === null ? "…" : `${fmt(toStakers, 6, locale)} oz`}</span>
            </div>
          </div>
          <Link href="/app/earn" className="mt-auto inline-flex items-center gap-2 pt-6 text-sm text-gold hover:text-gold-2">
            {t("nav.earn")} <Icon name="arrow" size={15} />
          </Link>
        </Reveal>
      </div>

      <Stagger className="grid gap-4 md:grid-cols-3">
        {(
          [
            { href: "/app/mint", icon: "coins", t: "nav.mint", d: "dash2.q.mint" },
            { href: "/app/earn", icon: "sprout", t: "nav.earn", d: "dash2.q.earn" },
            { href: "/app/stake", icon: "star", t: "nav.stake", d: "dash2.q.stake" },
          ] as { href: string; icon: string; t: Key; d: Key }[]
        ).map((q) => (
          <HoverCard key={q.href}>
            <Link href={q.href} className="flex items-center gap-4 p-5">
              <RingIcon name={q.icon} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t(q.t)}</div>
                <div className="text-sm text-mute">{t(q.d)}</div>
              </div>
              <Icon name="arrow" className="text-gold" />
            </Link>
          </HoverCard>
        ))}
      </Stagger>
    </div>
  );
}

function Allocation({ parts, ready, fmtV }: { parts: { label: string; v: number; c: string }[]; ready: boolean; fmtV: (n: number) => string }) {
  const t = useT();
  const total = parts.reduce((s, p) => s + p.v, 0);
  const r = 70;
  let start = 0;
  return (
    <div className="mt-6 flex flex-col items-center gap-8 sm:flex-row">
      <svg viewBox="0 0 200 200" className="h-52 w-52 shrink-0" role="img" aria-label={t("dash2.alloc")}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="#2a2733" strokeWidth="22" />
        {ready &&
          total > 0 &&
          parts.map((p) => {
            const frac = p.v / total;
            const rot = -90 + start * 360;
            start += frac;
            return frac > 0 ? (
              <motion.circle
                key={p.label}
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={p.c}
                strokeWidth="22"
                transform={`rotate(${rot} 100 100)`}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: Math.max(0, frac - 0.004) }}
                transition={{ duration: 1.1, ease: EASE }}
              />
            ) : null;
          })}
        <text x="100" y="98" textAnchor="middle" fontFamily="Fraunces Variable, serif" fontSize="20" fill="#f5f1e8">
          {ready ? fmtV(total).split(" ")[0] : "—"}
        </text>
        <text x="100" y="120" textAnchor="middle" fontSize="11" fill="#9d97a8">
          {t("dash2.totalGold")}
        </text>
      </svg>
      <ul className="w-full space-y-4">
        {parts.map((p) => (
          <li key={p.label} className="flex items-start gap-3">
            <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: p.c }} />
            <div>
              <div>{p.label}</div>
              <div className="num text-sm text-mute">
                {ready ? `${fmtV(p.v)} (${total > 0 ? ((p.v / total) * 100).toFixed(1) : "0.0"}%)` : "—"}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
