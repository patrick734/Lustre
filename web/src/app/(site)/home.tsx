"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { GoldBar, useGoldUnit } from "@/components/chrome";
import { Icon, RingIcon } from "@/components/icons";
import { CountUp, EASE, HoverCard, item, Reveal, Skeleton, Stagger } from "@/components/motion";
import { ADDR, DEPLOYED } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { fmt, short, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";

const FEATURES: { icon: string; t: Key; d: Key; href: string }[] = [
  { icon: "bars", t: "feat.backed.t", d: "feat.backed.d", href: "/reserves" },
  { icon: "trend", t: "feat.yield.t", d: "feat.yield.d", href: "/app/earn" },
  { icon: "shield", t: "feat.reserves.t", d: "feat.reserves.d", href: "/reserves" },
];

export function Home() {
  const t = useT();
  const locale = useLocale();
  const { lang } = usePrefs();
  const { live } = useLive();
  const g = useGoldUnit();
  const cjk = lang !== "en";

  const products: { t: Key; d: Key; live: boolean; why?: Key; href?: string }[] = [
    { t: "p.lgold.t", d: "p.lgold.d", live: DEPLOYED, href: "/app/mint" },
    { t: "p.st.t", d: "p.st.d", live: DEPLOYED, href: "/app/earn" },
    { t: "p.lev.t", d: "p.lev.d", live: false, why: "soon.tydro" },
    { t: "p.fund.t", d: "p.fund.d", live: false, why: "soon.nado" },
    { t: "p.basket.t", d: "p.basket.d", live: false, why: "soon.xstocks" },
  ];

  const stats: { k: string; v: number | null; f: (n: number) => string; good?: boolean }[] = [
    { k: t("live.reserves"), v: live ? live.held * g.factor : null, f: (n) => `${fmt(n, 2, locale)} ${g.label}` },
    { k: t("live.ratio"), v: live ? live.ratioBps / 100 : null, f: (n) => `${fmt(n, 2, locale)}%`, good: true },
    { k: t("live.tvl"), v: live ? live.supply * live.goldUsd : null, f: (n) => usd(n, locale) },
    { k: "XAU / USD", v: live ? live.goldUsd : null, f: (n) => usd(n, locale) },
  ];

  return (
    <div>
      {/* hero */}
      <section className="relative -mx-4 overflow-hidden px-4 pt-16 pb-10 text-center md:pt-24">
        <motion.div
          className="rays"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, rotate: [-1.2, 1.2, -1.2] }}
          transition={{ opacity: { duration: 1.2, ease: EASE }, rotate: { duration: 16, repeat: Infinity, ease: "easeInOut" } }}
        />
        <div className="relative mx-auto max-w-4xl">
          <Reveal>
            <div className="eyebrow">{t("hero.eyebrow2")}</div>
          </Reveal>
          <Reveal delay={0.06}>
            <h1 className={`font-display mt-5 leading-[1.02] font-normal ${cjk ? "text-5xl md:text-7xl" : "text-[3.4rem] md:text-[6.2rem]"}`}>
              {t("hero.l1")}
              <br />
              <span className="gold-text">{t("hero.l2")}</span>
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-paper/75">{t("hero.sub2")}</p>
          </Reveal>
          <Reveal delay={0.18}>
            <div className="mt-9 flex justify-center">
              <motion.div whileTap={{ scale: 0.98 }}>
                <Link href="/app" className="btn btn-gold !px-9 !py-4 text-base">
                  {t("hero.enter")} <Icon name="arrow" size={18} />
                </Link>
              </motion.div>
            </div>
          </Reveal>
        </div>

        <Stagger className="relative mx-auto mt-16 grid max-w-5xl gap-4 text-left md:grid-cols-3">
          {FEATURES.map((f) => (
            <HoverCard key={f.t} className="flex flex-col p-7">
              <RingIcon name={f.icon} size={52} />
              <h3 className="font-display mt-6 text-[1.7rem] leading-tight">{t(f.t)}</h3>
              <p className="mt-3 flex-1 leading-relaxed text-mute">{t(f.d)}</p>
              <div className="mt-6 border-t border-white/8 pt-5">
                <Link href={f.href} className="inline-flex items-center gap-2 text-gold hover:text-gold-2">
                  {t("learnMore")} <Icon name="arrow" size={16} />
                </Link>
              </div>
            </HoverCard>
          ))}
        </Stagger>
      </section>

      {/* live numbers */}
      {DEPLOYED && (
        <Reveal as="section" className="card mt-10 grid grid-cols-2 md:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.k} className={`px-6 py-6 ${i > 0 ? "md:border-l md:border-white/6" : ""} ${i % 2 ? "border-l border-white/6 md:border-l" : ""} ${i > 1 ? "border-t border-white/6 md:border-t-0" : ""}`}>
              <div className="text-xs tracking-[0.14em] text-mute uppercase">{s.k}</div>
              <div className={`font-display mt-2 text-3xl ${s.good ? "text-good" : ""}`}>{s.v === null ? <Skeleton className="h-8 w-28" /> : <CountUp value={s.v} format={s.f} />}</div>
            </div>
          ))}
        </Reveal>
      )}

      {/* 1 LGOLD = 1 oz */}
      <section className="grid items-center gap-10 py-24 md:grid-cols-[1fr_1.1fr]">
        <Reveal>
          <GoldBar className="float mx-auto w-full max-w-sm drop-shadow-[0_30px_60px_rgba(230,184,79,0.2)]" />
        </Reveal>
        <Reveal delay={0.08}>
          <div className="font-display text-4xl leading-tight md:text-5xl">
            1 <span className="gold-text">LGOLD</span> <span className="text-mute">=</span> 1 oz
            <br />
            <span className="text-mute">=</span> <span className="num">31.10</span> g
          </div>
          <p className="mt-4 max-w-md text-lg text-mute">{t("eq.sub")}</p>
          <Link href="/app/mint" className="btn btn-outline mt-7">
            {t("hero.mint")} <Icon name="arrow" size={16} />
          </Link>
        </Reveal>
      </section>

      {/* how it works */}
      <section className="pb-20">
        <Reveal>
          <div className="eyebrow">{t("how.eyebrow")}</div>
          <h2 className="font-display mt-2 mb-8 text-4xl md:text-5xl">{t("how.title")}</h2>
        </Reveal>
        <Stagger className="grid gap-4 md:grid-cols-3">
          {(["1", "2", "3"] as const).map((n) => (
            <HoverCard key={n} className="p-7">
              <div className="font-display gold-text text-5xl">0{n}</div>
              <h3 className="mt-5 text-lg font-semibold">{t(`how.${n}.t` as Key)}</h3>
              <p className="mt-2 leading-relaxed text-mute">{t(`how.${n}.d` as Key)}</p>
            </HoverCard>
          ))}
        </Stagger>
      </section>

      {/* products */}
      <section className="pb-20">
        <Reveal>
          <div className="eyebrow">{t("products.eyebrow")}</div>
          <h2 className="font-display mt-2 mb-8 text-4xl md:text-5xl">{t("products.title")}</h2>
        </Reveal>
        <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const body = (
              <>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <h3 className="font-display text-2xl">{t(p.t)}</h3>
                  <span className={`pill shrink-0 whitespace-nowrap ${p.live ? "!border-good/30 text-good" : "text-mute"}`}>
                    {p.live && <span className="h-1.5 w-1.5 rounded-full bg-good" />}
                    {p.live ? t("status.live") : t("status.soon")}
                  </span>
                </div>
                <p className="leading-relaxed text-mute">{t(p.d)}</p>
                {p.why && <p className="mt-4 border-t border-white/6 pt-4 text-xs text-mute/80">{t(p.why)}</p>}
                {p.live && (
                  <div className="mt-5 inline-flex items-center gap-2 text-sm text-gold">
                    {t("hero.enter")} <Icon name="arrow" size={15} />
                  </div>
                )}
              </>
            );
            return p.live && p.href ? (
              <HoverCard key={p.t} className="p-7">
                <Link href={p.href} className="block">
                  {body}
                </Link>
              </HoverCard>
            ) : (
              <motion.div key={p.t} variants={item} className="card p-7">
                {body}
              </motion.div>
            );
          })}
          <LstrCard />
        </Stagger>
      </section>
    </div>
  );
}

function LstrCard() {
  const t = useT();
  const live = Boolean(ADDR.lstr);
  return (
    <HoverCard className="p-7">
      <Link href="/lstr" className="flex h-full flex-col">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="font-display text-2xl">$LSTR</h3>
          <span className={`pill shrink-0 whitespace-nowrap ${live ? "!border-good/30 text-good" : "!border-gold/30 text-gold"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-good" : "bg-gold"}`} />
            {live ? t("status.live") : t("lstr.soon")}
          </span>
        </div>
        <p className="flex-1 leading-relaxed text-mute">{t("lstr.teaser")}</p>
        <div className="mt-5 inline-flex items-center gap-2 text-sm text-gold">
          {live && ADDR.lstr ? short(ADDR.lstr) : "hookit.fun"} <Icon name="arrow" size={15} />
        </div>
      </Link>
    </HoverCard>
  );
}
