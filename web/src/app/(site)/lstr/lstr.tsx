"use client";

import Link from "next/link";
import { useState } from "react";
import { Coin } from "@/components/chrome";
import { Icon, RingIcon } from "@/components/icons";
import { CountUp, HoverCard, Reveal, Skeleton, Stagger } from "@/components/motion";
import { ADDR, explorerAddress, HOOKIT_URL, X_URL } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { fmt, fmtCompact } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";

export function Lstr() {
  const t = useT();
  const locale = useLocale();
  const { live } = useLive();
  const [copied, setCopied] = useState(false);
  const token = ADDR.lstr;
  const share = live ? live.split.staking / 100 : 50;

  const uses: { icon: string; t: Key; d: string; href: string; cta: Key }[] = [
    { icon: "coins", t: "lstrp.fees.t", d: t("lstrp.fees.d", { p: fmt(share, 0, locale) }), href: "/app/stake", cta: "nav.stake" },
    { icon: "vote", t: "lstrp.vote.t", d: t("lstrp.vote.d"), href: "/app/stake", cta: "nav.stake" },
    { icon: "gift", t: "lstrp.points.t", d: t("lstrp.points.d"), href: "/points", cta: "nav.points" },
  ];

  return (
    <div className="py-14">
      <section className="grid items-center gap-10 md:grid-cols-[1.3fr_1fr]">
        <div>
          <Reveal>
            <div className="eyebrow">{t("lstrp.eyebrow")}</div>
            <h1 className="font-display mt-3 text-5xl leading-[1.05] md:text-7xl">
              <span className="gold-text">$LSTR</span>
            </h1>
          </Reveal>
          <Reveal delay={0.06}>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-paper/75">{t("lstrp.sub")}</p>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={HOOKIT_URL} target="_blank" rel="noreferrer" className="btn btn-gold !px-7 !py-3.5">
                {token ? t("lstrp.trade") : t("lstrp.open")} <Icon name="external" size={16} />
              </a>
              <a href={X_URL} target="_blank" rel="noreferrer" className="btn btn-ghost !px-7 !py-3.5">
                {t("lstrp.follow")}
              </a>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.1} className="flex justify-center">
          <div className="float">
            <Coin size={200} />
          </div>
        </Reveal>
      </section>

      <Reveal as="section" className="card mt-14 p-6 md:p-8">
        {token ? (
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2 text-xs tracking-[0.14em] text-good uppercase">
                <span className="live-dot" /> {t("lstrp.liveOn")}
              </div>
              <div className="mt-3 text-sm text-mute">{t("lstrp.address")}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <code className="num rounded-lg bg-black/30 px-3 py-2 text-sm break-all">{token}</code>
                <button className="btn btn-ghost !px-3 !py-2 text-xs" onClick={() => navigator.clipboard.writeText(token).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}>
                  <Icon name="copy" size={14} /> {copied ? t("contracts.copied") : t("contracts.copy")}
                </button>
                <a href={explorerAddress(token)} target="_blank" rel="noreferrer" className="btn btn-ghost !px-3 !py-2 text-xs">
                  <Icon name="external" size={14} /> {t("shell.explorer")}
                </a>
              </div>
              <p className="mt-3 text-xs text-mute">{t("lstrp.onlyThis")}</p>
            </div>
            <div>
              <div className="text-sm text-mute">{t("lstrp.supply")}</div>
              <div className="font-display mt-2 text-3xl">
                {live?.lstrSupply != null ? <CountUp value={live.lstrSupply} format={(n) => fmtCompact(n, locale)} /> : <Skeleton className="h-8 w-28" />}
              </div>
            </div>
            <div>
              <div className="text-sm text-mute">{t("lstrp.staked")}</div>
              <div className="font-display mt-2 text-3xl">
                {live ? <CountUp value={live.stakedLstr} format={(n) => fmtCompact(n, locale)} /> : <Skeleton className="h-8 w-28" />}
              </div>
              {live?.lstrSupply ? <div className="num mt-1 text-xs text-mute">{fmt((live.stakedLstr / live.lstrSupply) * 100, 2, locale)}%</div> : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <RingIcon name="clock" size={48} />
              <div>
                <h2 className="font-display text-2xl">{t("lstrp.soonTitle")}</h2>
                <p className="mt-1.5 max-w-xl leading-relaxed text-mute">{t("lstrp.soonBody")}</p>
              </div>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-mute md:text-right">{t("lstrp.addrSoon")}</p>
          </div>
        )}
      </Reveal>

      <section className="mt-20">
        <Reveal>
          <h2 className="font-display mb-8 text-4xl">{t("lstrp.usesTitle")}</h2>
        </Reveal>
        <Stagger className="grid gap-4 md:grid-cols-3">
          {uses.map((u) => (
            <HoverCard key={u.t} className="flex flex-col p-7">
              <RingIcon name={u.icon} size={48} />
              <h3 className="font-display mt-5 text-2xl">{t(u.t)}</h3>
              <p className="mt-2 flex-1 leading-relaxed text-mute">{u.d}</p>
              <div className="mt-6 border-t border-white/8 pt-5">
                <Link href={u.href} className="inline-flex items-center gap-2 text-gold hover:text-gold-2">
                  {t(u.cta)} <Icon name="arrow" size={16} />
                </Link>
              </div>
            </HoverCard>
          ))}
        </Stagger>
      </section>
    </div>
  );
}
