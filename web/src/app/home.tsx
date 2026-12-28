"use client";

import Link from "next/link";
import { Gold, GoldBar } from "@/components/chrome";
import { DEPLOYED, LSTR_SUPPLY } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { fmt, pct, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";

const TOKENOMICS: { k: Key; v: Key; pct: number; c: string }[] = [
  { k: "tk.community", v: "tk.community.v", pct: 40, c: "#e6b84f" },
  { k: "tk.ecosystem", v: "tk.ecosystem.v", pct: 20, c: "#f6e3a8" },
  { k: "tk.team", v: "tk.team.v", pct: 15, c: "#b8862d" },
  { k: "tk.treasury", v: "tk.treasury.v", pct: 10, c: "#7b61ff" },
  { k: "tk.marketing", v: "tk.marketing.v", pct: 10, c: "#a594ff" },
  { k: "tk.advisors", v: "tk.advisors.v", pct: 5, c: "#5c5470" },
];

const ICONS: Record<string, React.ReactNode> = {
  backed: <path d="M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6l-8-3Zm-3.5 9 2.5 2.5L16 9.5" />,
  earn: <path d="M4 17 9.5 11.5l3.5 3.5L20 8m0 0h-5m5 0v5" />,
  ink: <path d="M4 7h16M4 12h16M4 17h10m4 0h2" />,
  noMint: <path d="M12 3v3m0 12v3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M3 12h3m12 0h3M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z" />,
};

function Icon({ name }: { name: string }) {
  return (
    <span className="grid h-11 w-11 place-items-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ICONS[name]}
      </svg>
    </span>
  );
}

export function Home() {
  const t = useT();
  const locale = useLocale();
  const { live } = useLive();
  const { lang } = usePrefs();
  const cjk = lang !== "en";

  const products: { t: Key; d: Key; live: boolean; why?: Key; href?: string }[] = [
    { t: "p.lgold.t", d: "p.lgold.d", live: DEPLOYED, href: "/app" },
    { t: "p.st.t", d: "p.st.d", live: DEPLOYED, href: "/app?tab=earn" },
    { t: "p.lev.t", d: "p.lev.d", live: false, why: "soon.tydro" },
    { t: "p.fund.t", d: "p.fund.d", live: false, why: "soon.nado" },
    { t: "p.basket.t", d: "p.basket.d", live: false, why: "soon.xstocks" },
  ];

  return (
    <div>
      {/* hero */}
      <section className="grid items-center gap-12 pt-14 pb-20 md:grid-cols-[1.15fr_1fr] md:pt-20">
        <div className="space-y-7">
          <div className="eyebrow">{t("hero.eyebrow")}</div>
          <h1 className={`font-display leading-[1.05] font-medium ${cjk ? "text-5xl md:text-7xl" : "text-6xl md:text-8xl"}`}>
            <span className="gold-text">{t("hero.title")}</span>
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-mute">{t("hero.sub")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/app" className="btn btn-gold !px-7 !py-3.5">
              {t("hero.mint")}
            </Link>
            <Link href="/reserves" className="btn btn-ghost !px-7 !py-3.5">
              {t("hero.check")} →
            </Link>
          </div>
        </div>

        <div className="relative">
          <GoldBar className="float mx-auto w-full max-w-md drop-shadow-[0_30px_60px_rgba(230,184,79,0.25)]" />
          {DEPLOYED && (
            <div className="card absolute right-0 -bottom-6 w-64 p-5 md:-right-2">
              <div className="mb-3 flex items-center gap-2 text-xs text-good">
                <span className="live-dot" />
                {t("hero.proof")}
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs text-mute">{t("live.ratio")}</div>
                  <div className="num font-display text-3xl text-good">{live ? pct(live.ratioBps) : "…"}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-mute">{t("live.reserves")}</div>
                  <div className="text-lg">{live ? <Gold oz={live.held} digits={2} /> : "…"}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* live numbers */}
      {DEPLOYED && (
        <section className="card grid grid-cols-2 divide-white/6 md:grid-cols-4 md:divide-x">
          {[
            [t("live.reserves"), live ? <Gold oz={live.held} digits={2} /> : "…"],
            [t("live.ratio"), live ? <span className="text-good">{pct(live.ratioBps)}</span> : "…"],
            [t("live.tvl"), live ? usd(live.supply * live.goldUsd, locale) : "…"],
            ["XAU / USD", live ? usd(live.goldUsd, locale) : "…"],
          ].map(([k, v], i) => (
            <div key={i} className="px-6 py-6">
              <div className="text-xs tracking-wide text-mute uppercase">{k}</div>
              <div className="num font-display mt-1 text-3xl">{v}</div>
            </div>
          ))}
        </section>
      )}

      {/* 1 LGOLD = 1 oz */}
      <section className="py-24 text-center">
        <div className="font-display text-[1.75rem] whitespace-nowrap sm:text-5xl md:text-6xl">
          1 <span className="gold-text">LGOLD</span> <span className="text-mute">=</span> 1 oz <span className="text-mute">=</span>{" "}
          <span className="num">31.10</span> g
        </div>
        <p className="mt-4 text-mute">{t("eq.sub")}</p>
      </section>

      {/* how it works */}
      <section className="pb-20">
        <h2 className="font-display mb-8 text-4xl">{t("how.title")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {(["1", "2", "3"] as const).map((n) => (
            <div key={n} className="card p-7">
              <div className="font-display gold-text text-5xl">0{n}</div>
              <h3 className="mt-4 text-lg font-semibold">{t(`how.${n}.t` as Key)}</h3>
              <p className="mt-2 leading-relaxed text-mute">{t(`how.${n}.d` as Key)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* why */}
      <section className="pb-20">
        <h2 className="font-display mb-8 text-4xl">{t("why.title")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(["backed", "earn", "ink", "noMint"] as const).map((k) => (
            <div key={k} className="card flex gap-5 p-7">
              <Icon name={k} />
              <div>
                <h3 className="mb-1.5 text-lg font-semibold">{t(`why.${k}.t` as Key)}</h3>
                <p className="leading-relaxed text-mute">{t(`why.${k}.d` as Key)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* products */}
      <section className="pb-20">
        <h2 className="font-display mb-8 text-4xl">{t("products.title")}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const body = (
              <div className={`card h-full p-7 ${p.live ? "card-hover" : ""}`}>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="font-display text-2xl">{t(p.t)}</h3>
                  <span className={`pill shrink-0 whitespace-nowrap ${p.live ? "!border-good/30 text-good" : "text-mute"}`}>
                    {p.live && <span className="h-1.5 w-1.5 rounded-full bg-good" />}
                    {p.live ? t("status.live") : t("status.soon")}
                  </span>
                </div>
                <p className="leading-relaxed text-mute">{t(p.d)}</p>
                {p.why && <p className="mt-4 border-t border-white/6 pt-4 text-xs text-mute/80">{t(p.why)}</p>}
                {p.live && <div className="mt-5 text-sm text-gold">{t("nav.app")} →</div>}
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

      {/* LSTR */}
      <section className="card grid items-center gap-10 p-8 md:grid-cols-[auto_1fr] md:p-12">
        <Donut />
        <div className="space-y-5">
          <div>
            <div className="eyebrow">{t("lstr.tokenomics")}</div>
            <h2 className="font-display mt-2 text-4xl">{t("lstr.title")}</h2>
            <p className="mt-3 max-w-xl leading-relaxed text-mute">{t("lstr.body")}</p>
          </div>
          <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {TOKENOMICS.map((r) => (
              <li key={r.k} className="flex gap-3">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.c }} />
                <div>
                  <div className="text-sm">
                    <span className="num font-semibold">{r.pct}%</span> {t(r.k)}
                  </div>
                  <div className="text-xs text-mute">{t(r.v)}</div>
                </div>
              </li>
            ))}
          </ul>
          {live && (
            <p className="num text-sm text-mute">
              {t("lstr.staked")}: {fmt(live.stakedLstr, 0, locale)} LSTR ({fmt((live.stakedLstr / LSTR_SUPPLY) * 100, 2, locale)}%)
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function Donut() {
  const r = 70;
  const C = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-56 w-56" role="img" aria-label="LSTR allocation">
      <g transform="rotate(-90 100 100)">
        {TOKENOMICS.map((s) => {
          const len = (s.pct / 100) * C;
          const el = <circle key={s.k} cx="100" cy="100" r={r} fill="none" stroke={s.c} strokeWidth="22" strokeDasharray={`${len - 2} ${C - len + 2}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </g>
      <text x="100" y="96" textAnchor="middle" fontFamily="Fraunces Variable, serif" fontSize="26" fill="#f5f1e8">
        100M
      </text>
      <text x="100" y="118" textAnchor="middle" fontSize="11" fill="#9d97a8" letterSpacing="2">
        LSTR
      </text>
    </svg>
  );
}
