"use client";

import Link from "next/link";
import { Gold } from "@/components/chrome";
import { DEPLOYED, LSTR_SUPPLY } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { fmt, pct, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";

const TOKENOMICS: { k: Key; v: Key; pct: number }[] = [
  { k: "tk.community", v: "tk.community.v", pct: 40 },
  { k: "tk.ecosystem", v: "tk.ecosystem.v", pct: 20 },
  { k: "tk.team", v: "tk.team.v", pct: 15 },
  { k: "tk.treasury", v: "tk.treasury.v", pct: 10 },
  { k: "tk.marketing", v: "tk.marketing.v", pct: 10 },
  { k: "tk.advisors", v: "tk.advisors.v", pct: 5 },
];

export function Home() {
  const t = useT();
  const locale = useLocale();
  const { live } = useLive();

  const products: { t: Key; d: Key; live: boolean; why?: Key; href?: string }[] = [
    { t: "p.lgold.t", d: "p.lgold.d", live: DEPLOYED, href: "/app" },
    { t: "p.st.t", d: "p.st.d", live: DEPLOYED, href: "/app?tab=earn" },
    { t: "p.lev.t", d: "p.lev.d", live: false, why: "soon.tydro" },
    { t: "p.fund.t", d: "p.fund.d", live: false, why: "soon.nado" },
    { t: "p.basket.t", d: "p.basket.d", live: false, why: "soon.xstocks" },
  ];

  return (
    <div>
      <section className="grid items-center gap-10 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
        <div className="space-y-6">
          <h1 className="gold-text text-5xl font-bold leading-tight md:text-7xl">{t("hero.title")}</h1>
          <p className="max-w-xl text-lg leading-relaxed text-mute">{t("hero.sub")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/app" className="btn btn-gold">
              {t("hero.mint")}
            </Link>
            <Link href="/reserves" className="btn btn-ghost">
              {t("hero.check")} →
            </Link>
          </div>
        </div>
        <div className="card space-y-5 p-6">
          {!DEPLOYED ? (
            <p className="text-mute">{t("notDeployed")}</p>
          ) : (
            <>
              <Stat label={t("live.reserves")} value={live ? <Gold oz={live.held} className="text-3xl font-semibold" /> : "…"} />
              <Stat
                label={t("live.ratio")}
                value={<span className={`num text-3xl font-semibold ${live && live.ratioBps < 10_000 ? "text-bad" : "text-good"}`}>{live ? pct(live.ratioBps) : "…"}</span>}
              />
              <Stat
                label={t("live.tvl")}
                value={<span className="num text-3xl font-semibold">{live ? usd(live.supply * live.goldUsd, locale) : "…"}</span>}
              />
              <Link href="/reserves" className="block text-sm text-gold hover:underline">
                {t("hero.check")} →
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="py-10">
        <h2 className="mb-6 text-2xl font-semibold">{t("why.title")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(["backed", "earn", "ink", "noMint"] as const).map((k) => (
            <div key={k} className="card p-6">
              <h3 className="mb-2 font-semibold text-gold-2">{t(`why.${k}.t` as Key)}</h3>
              <p className="leading-relaxed text-mute">{t(`why.${k}.d` as Key)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-10">
        <h2 className="mb-6 text-2xl font-semibold">{t("products.title")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {products.map((p) => {
            const body = (
              <div className={`card h-full p-6 ${p.live ? "hover:border-gold/60" : "opacity-80"}`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{t(p.t)}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${p.live ? "bg-good/15 text-good" : "bg-ink-3 text-mute"}`}>
                    {p.live ? t("status.live") : t("status.soon")}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-mute">{t(p.d)}</p>
                {p.why && <p className="mt-3 text-xs text-mute/80">{t(p.why)}</p>}
              </div>
            );
            return p.live && p.href ? (
              <Link key={p.t} href={p.href}>
                {body}
              </Link>
            ) : (
              <div key={p.t}>{body}</div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-6 py-10 md:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">{t("lstr.title")}</h2>
          <p className="leading-relaxed text-mute">{t("lstr.body")}</p>
          {live && (
            <p className="num text-sm text-mute">
              {t("lstr.staked")}: {fmt(live.stakedLstr, 0, locale)} LSTR ({fmt((live.stakedLstr / LSTR_SUPPLY) * 100, 2, locale)}%)
            </p>
          )}
        </div>
        <div className="card overflow-hidden">
          <div className="border-b border-line px-5 py-3 text-sm font-semibold">{t("lstr.tokenomics")} · 100,000,000 LSTR</div>
          <table className="w-full text-sm">
            <tbody>
              {TOKENOMICS.map((r) => (
                <tr key={r.k} className="border-b border-line/50 last:border-0">
                  <td className="w-16 px-5 py-3 text-gold">{r.pct}%</td>
                  <td className="px-2 py-3">
                    <div className="font-medium">{t(r.k)}</div>
                    <div className="text-xs text-mute">{t(r.v)}</div>
                  </td>
                  <td className="num px-5 py-3 text-right text-mute">{fmt((r.pct * LSTR_SUPPLY) / 100, 0, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs uppercase tracking-wider text-mute">{label}</div>
      {value}
    </div>
  );
}
