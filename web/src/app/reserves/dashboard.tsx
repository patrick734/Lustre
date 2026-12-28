"use client";

import { useEffect, useMemo, useState } from "react";
import { ADDR, DEPLOYED, explorerAddress, explorerTx, LSTR_SUPPLY } from "@/lib/config";
import { Gold } from "@/components/chrome";
import { porAbi } from "@/lib/abi";
import { ago, fmt, pct, short, usd } from "@/lib/format";
import { useLive, type Live } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";
import { useWallet } from "@/lib/wallet";
import { browserClient } from "@/lib/chain";

type History = {
  snapshots: { time: number; held: number; supply: number; ratioBps: number; tx: string }[];
  daily: Record<string, { minted: number; redeemed: number }>;
  reports: { time: number; profit: number }[];
  distributions: { time: number; token: string; staking: number; vault: number; treasury: number; insurance: number }[];
  syncedTo: string;
};

function useHistory() {
  const [h, setH] = useState<History | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () =>
      fetch("/api/history")
        .then((r) => r.json())
        .then((j) => alive && setH(j))
        .catch(() => {});
    run();
    const id = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return h;
}

function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

export function Dashboard() {
  const t = useT();
  const { live, error } = useLive();
  const h = useHistory();

  if (!DEPLOYED)
    return (
      <Shell>
        <p className="card p-6 text-mute">{t("notDeployed")}</p>
      </Shell>
    );

  return (
    <Shell>
      {error && !live && <p className="card p-4 text-sm text-bad">{error}</p>}
      {live && <Warnings live={live} />}
      <Tiles live={live} h={h} />
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Flow h={h} />
        <Usage live={live} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Snapshots h={h} />
        <div className="space-y-4">
          <Attestation live={live} />
          <Fees live={live} h={h} />
        </div>
      </div>
      <Contracts live={live} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="space-y-4 py-10">
      <div className="mb-8">
        <div className="eyebrow">Ink · on-chain</div>
        <h1 className="font-display mt-2 text-5xl">{t("dash.title")}</h1>
        <p className="mt-3 text-mute">{t("dash.sub")}</p>
      </div>
      {children}
    </div>
  );
}

function Warnings({ live }: { live: Live }) {
  const t = useT();
  const locale = useLocale();
  const items: string[] = [];
  if (live.supply > 0 && live.ratioBps < 10_000) items.push(t("warn.under"));
  if (live.redeemPaused) items.push(t("warn.redeemPaused", { t: new Date(live.redeemPausedUntil * 1000).toLocaleString(locale) }));
  if (live.mintPaused) items.push(t("warn.mintPaused"));
  if (!items.length) return null;
  return (
    <div role="alert" className="rounded-xl border border-bad/60 bg-bad/10 p-4 text-sm text-bad">
      {items.map((s) => (
        <p key={s}>{s}</p>
      ))}
    </div>
  );
}

function Tile({ label, children, foot }: { label: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="card flex min-h-32 flex-col justify-between gap-2 p-5">
      <div className="text-xs uppercase tracking-wider text-mute">{label}</div>
      <div className="num font-display text-3xl md:text-4xl">{children}</div>
      {foot && <div className="text-xs text-mute">{foot}</div>}
    </div>
  );
}

function Tiles({ live, h }: { live: Live | null; h: History | null }) {
  const t = useT();
  const locale = useLocale();
  const { lang } = usePrefs();
  const now = useNow();
  const stApy = useMemo(() => {
    if (!live || !h || live.vaultAssets <= 0) return 0;
    const since = now / 1000 - 7 * 86400;
    const profit = h.reports.filter((r) => r.time >= since).reduce((s, r) => s + r.profit, 0);
    return (profit / live.vaultAssets) * (365 / 7) * 100;
  }, [live, h, now]);

  if (!live)
    return (
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card h-32 animate-pulse" />
        ))}
      </div>
    );
  const ok = live.ratioBps >= 10_000;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
      <Tile
        label={t("dash.ratio")}
        foot={live.snapshot ? t("dash.lastSnap", { t: ago(now / 1000 - live.snapshot.time, lang) }) : t("dash.noSnap")}
      >
        <span className={`num ${ok ? "text-good" : "text-bad"}`}>{pct(live.ratioBps)}</span>
      </Tile>
      <Tile
        label={t("dash.held")}
        foot={
          <a href={`${explorerAddress(ADDR.backing)}?tab=holders`} target="_blank" rel="noreferrer" className="text-gold hover:underline">
            {t("dash.share", { p: `${fmt(live.backingOnInk > 0 ? (live.held / live.backingOnInk) * 100 : 0, 2, locale)}%` })}
          </a>
        }
      >
        <Gold oz={live.held} />
      </Tile>
      <Tile label={t("dash.supply")} foot={<span className="num">LGOLD · {fmt(live.supply, 6, locale)} oz</span>}>
        <Gold oz={live.supply} />
      </Tile>
      <Tile label={t("dash.tvl")} foot={t("dash.priceNote", { p: usd(live.goldUsd, locale) })}>
        <span className="num">{usd(live.supply * live.goldUsd, locale)}</span>
      </Tile>
      <Tile label={t("dash.yields")} foot={t("dash.stApy")}>
        <span className="num">{fmt(stApy, 2, locale)}%</span>
      </Tile>
      <Tile label={t("dash.lstr")} foot={`${t("lstr.staked")}: ${fmt((live.stakedLstr / LSTR_SUPPLY) * 100, 2, locale)}%`}>
        <span className="text-lg text-mute md:text-xl">{t("dash.lstrNotTrading")}</span>
      </Tile>
      <p className="num col-span-full text-xs text-mute">{t("dash.lastRead", { n: live.block.toString(), t: ago((now - live.readAt) / 1000, lang) })}</p>
    </div>
  );
}

function Flow({ h }: { h: History | null }) {
  const t = useT();
  const { unit } = usePrefs();
  const days = useMemo(() => {
    const out: { d: string; minted: number; redeemed: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      out.push({ d, minted: h?.daily[d]?.minted ?? 0, redeemed: h?.daily[d]?.redeemed ?? 0 });
    }
    return out;
  }, [h]);
  const max = Math.max(...days.map((x) => Math.max(x.minted, x.redeemed)), 0);
  const W = 600;
  const H = 180;
  const bw = W / days.length;
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{t("flow.title")}</h2>
        <div className="flex gap-3 text-xs text-mute">
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-sm bg-gold" /> {t("flow.minted")}
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-sm bg-violet" /> {t("flow.redeemed")}
          </span>
        </div>
      </div>
      {max === 0 ? (
        <p className="py-16 text-center text-sm text-mute">{t("flow.empty")}</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full" role="img" aria-label={t("flow.title")} data-unit={unit}>
          {days.map((x, i) => {
            const hm = (x.minted / max) * H;
            const hr = (x.redeemed / max) * H;
            return (
              <g key={x.d}>
                <title>{`${x.d}: +${x.minted.toFixed(4)} oz / −${x.redeemed.toFixed(4)} oz`}</title>
                <rect x={i * bw + 2} y={H - hm} width={bw / 2 - 2} height={hm} rx="2" fill="#e9b949" />
                <rect x={i * bw + bw / 2} y={H - hr} width={bw / 2 - 2} height={hr} rx="2" fill="#6b4bff" />
              </g>
            );
          })}
          <text x="0" y={H + 16} fill="#b3abd6" fontSize="11">
            {days[0].d}
          </text>
          <text x={W} y={H + 16} fill="#b3abd6" fontSize="11" textAnchor="end">
            {days[days.length - 1].d}
          </text>
        </svg>
      )}
    </div>
  );
}

function Usage({ live }: { live: Live | null }) {
  const t = useT();
  if (!live) return <div className="card h-full min-h-48 animate-pulse" />;
  const total = live.supply || 1;
  const parts = [
    { label: t("usage.st"), v: live.inVault, c: "#e9b949" },
    { label: t("usage.staking"), v: live.inStaking, c: "#f7e7b0" },
    { label: t("usage.other"), v: Math.max(0, live.supply - live.inVault - live.inStaking), c: "#6b4bff" },
  ];
  return (
    <div className="card p-5">
      <h2 className="mb-4 font-semibold">{t("usage.title")}</h2>
      <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-ink-3">
        {parts.map((p) => (
          <div key={p.label} style={{ width: `${(p.v / total) * 100}%`, background: p.c }} />
        ))}
      </div>
      <ul className="space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-mute">
              <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.c }} /> {p.label}
            </span>
            <Gold oz={p.v} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Snapshots({ h }: { h: History | null }) {
  const t = useT();
  const locale = useLocale();
  const { address, wallet } = useWallet();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const rows = (h?.snapshots ?? []).slice(-12).reverse();

  async function take() {
    const w = wallet();
    if (!w || !ADDR.por) return;
    setBusy(true);
    setMsg(t("tx.wait"));
    try {
      const hash = await w.writeContract({ address: ADDR.por, abi: porAbi, functionName: "snapshot", account: address!, chain: w.chain });
      setMsg(t("tx.pending"));
      await browserClient().waitForTransactionReceipt({ hash });
      setMsg(t("tx.done"));
    } catch (e) {
      const err = e as { shortMessage?: string; message?: string };
      setMsg(t("tx.failed", { e: err.shortMessage ?? err.message ?? String(e) }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="font-semibold">{t("snaps.title")}</h2>
        {address && (
          <button className="btn btn-ghost !px-3 !py-1.5 text-xs" disabled={busy} onClick={take}>
            {t("snaps.take")}
          </button>
        )}
      </div>
      {msg && <p className="border-b border-line px-5 py-2 text-xs text-mute">{msg}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-mute">
            <tr>
              <th className="px-5 py-2 font-normal">{t("snaps.time")}</th>
              <th className="px-2 py-2 font-normal">{t("snaps.held")}</th>
              <th className="px-2 py-2 font-normal">{t("snaps.supply")}</th>
              <th className="px-2 py-2 font-normal">{t("snaps.ratio")}</th>
              <th className="px-5 py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-mute">
                  {t("dash.noSnap")}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.tx} className="border-t border-line/50">
                <td className="num px-5 py-2">{new Date(r.time * 1000).toLocaleString(locale)}</td>
                <td className="px-2 py-2">
                  <Gold oz={r.held} />
                </td>
                <td className="px-2 py-2">
                  <Gold oz={r.supply} />
                </td>
                <td className={`num px-2 py-2 ${r.ratioBps >= 10_000 ? "text-good" : "text-bad"}`}>{pct(r.ratioBps)}</td>
                <td className="px-5 py-2 text-right">
                  <a href={explorerTx(r.tx)} target="_blank" rel="noreferrer" className="text-gold hover:underline">
                    tx ↗
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Attestation({ live }: { live: Live | null }) {
  const t = useT();
  const locale = useLocale();
  const a = live?.attestation;
  return (
    <div className="card p-5 text-sm">
      <h2 className="mb-3 font-semibold">{t("attest.title")}</h2>
      {!a ? (
        <p className="text-mute">{t("attest.none")}</p>
      ) : (
        <dl className="space-y-1">
          <div className="flex justify-between gap-3">
            <dt className="text-mute">{t("attest.date")}</dt>
            <dd>{new Date(a.date * 1000).toLocaleDateString(locale)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-mute">Auditor</dt>
            <dd>{a.auditor}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-mute">{t("attest.hash")}</dt>
            <dd className="num">{short(a.hash)}</dd>
          </div>
          {/^https:\/\//.test(a.url) && (
            <a href={a.url} target="_blank" rel="noreferrer" className="text-gold hover:underline">
              PDF ↗
            </a>
          )}
        </dl>
      )}
    </div>
  );
}

function Fees({ live, h }: { live: Live | null; h: History | null }) {
  const t = useT();
  const locale = useLocale();
  const now = useNow(60_000);
  const week = useMemo(() => {
    const since = now / 1000 - 7 * 86400;
    const out = { lgold: 0, usdt: 0 };
    for (const d of h?.distributions ?? []) {
      if (d.time < since) continue;
      const sum = d.staking + d.vault + d.treasury + d.insurance;
      if (d.token.toLowerCase() === ADDR.lgold?.toLowerCase()) out.lgold += sum;
      else if (d.token.toLowerCase() === ADDR.usdt0.toLowerCase()) out.usdt += sum;
    }
    return out;
  }, [h, now]);
  if (!live) return <div className="card h-40 animate-pulse" />;
  const s = live.split;
  return (
    <div className="card space-y-2 p-5 text-sm">
      <h2 className="mb-1 font-semibold">{t("fees.title")}</h2>
      <Row k={t("fees.mint")} v={pct(live.mintFeeBps)} />
      <Row k={t("fees.redeem")} v={pct(live.redeemFeeBps)} />
      <Row
        k={t("fees.split")}
        v={`${s.staking / 100}% ${t("fees.stakers")} · ${s.vault / 100}% ${t("fees.vault")} · ${s.treasury / 100}% ${t("fees.treasury")} · ${s.insurance / 100}% ${t("fees.insurance")}`}
      />
      <Row k={t("fees.week")} v={<><Gold oz={week.lgold} digits={6} />{week.usdt > 0 && <span className="num"> + {fmt(week.usdt, 2, locale)} USDT0</span>}</>} />
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <span className="text-mute">{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}

function Contracts({ live }: { live: Live | null }) {
  const t = useT();
  const [copied, setCopied] = useState<string | null>(null);
  const list: [string, string | null][] = [
    ["LGOLD", ADDR.lgold],
    ["stLGOLD", ADDR.stLgold],
    ["XAUt0 (backing)", ADDR.backing],
    ["Proof of Reserves", ADDR.por],
    ["LSTR", ADDR.lstr],
    ["sLSTR staking", ADDR.staking],
    ["Fee router", ADDR.feeRouter],
    ["Zap", ADDR.zap],
    ["Fair launch sale", ADDR.sale],
    ["Timelock", ADDR.timelock],
    ["Governor", ADDR.governor],
  ];
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line px-5 py-3">
        <h2 className="font-semibold">{t("contracts.title")}</h2>
      </div>
      <ul className="divide-y divide-line/50 text-sm">
        {list
          .filter(([, a]) => a)
          .map(([name, a]) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
              <span className="text-mute">{name}</span>
              <span className="flex items-center gap-3">
                <a href={explorerAddress(a!)} target="_blank" rel="noreferrer" className="num font-mono text-xs hover:text-gold">
                  {a}
                </a>
                <button
                  className="text-xs text-gold"
                  onClick={() => {
                    navigator.clipboard?.writeText(a!);
                    setCopied(a);
                    setTimeout(() => setCopied(null), 1500);
                  }}
                >
                  {copied === a ? t("contracts.copied") : t("contracts.copy")}
                </button>
              </span>
            </li>
          ))}
        {live && (
          <>
            <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
              <span className="text-mute">{t("contracts.owner")}</span>
              <a href={explorerAddress(live.owner)} target="_blank" rel="noreferrer" className="num font-mono text-xs hover:text-gold">
                {live.owner}
              </a>
            </li>
            {live.timelockDelay !== null && (
              <li className="flex items-center justify-between gap-2 px-5 py-2.5">
                <span className="text-mute">{t("contracts.delay")}</span>
                <span className="num">{Math.round(live.timelockDelay / 3600)} h</span>
              </li>
            )}
          </>
        )}
      </ul>
    </div>
  );
}
