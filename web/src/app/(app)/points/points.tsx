"use client";

import { Reveal, Skeleton } from "@/components/motion";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { zeroAddress, type Address } from "viem";
import { ConnectButton } from "@/components/chrome";
import { referralsAbi } from "@/lib/abi";
import { browserClient } from "@/lib/chain";
import { ADDR, explorerAddress, explorerTx, SITE_URL } from "@/lib/config";
import { ago, fmt, short } from "@/lib/format";
import { useLocale, usePrefs, useT } from "@/lib/prefs";
import { storedReferral } from "@/lib/referral";
import { useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

type Entry = { rank: number; points: number; base: number; referralBonus: number; bySource: Record<string, number>; referrer: string | null; invites: number };
type Data = {
  season: string;
  seasonStart: number;
  seasonEnd: number;
  asOf: number;
  block: string;
  final: boolean;
  sources: { name: string; pointsPerUnitPerDay: number }[];
  referral: { bonusBps: number; maxBonusPoints: number } | null;
  totalPoints: number;
  accounts: number;
  leaderboard: (Entry & { address: string })[];
  me: Entry | null;
};

export function Points() {
  const t = useT();
  const locale = useLocale();
  const { lang } = usePrefs();
  const { address } = useWallet();
  const [d, setD] = useState<Data | null | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now() / 1000);

  const load = useCallback(() => {
    fetch(`/api/points${address ? `?address=${address}` : ""}`)
      .then((r) => r.json())
      .then(setD)
      .catch(() => setD(null));
  }, [address]);

  useEffect(() => {
    load();
    const id = setInterval(() => (setNow(Date.now() / 1000), load()), 60_000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className="space-y-6">
      <Reveal>
        <h1 className="font-display text-5xl">{t("pts.title")}</h1>
        <p className="mt-2 max-w-2xl text-mute">{t("pts.sub")}</p>
        {d && (
          <p className="mt-2 text-sm text-gold">
            {!d.final && now < d.seasonEnd ? t("pts.ends", { s: d.season, t: new Date(d.seasonEnd * 1000).toLocaleString(locale) }) : t("pts.ended", { s: d.season })}
          </p>
        )}
      </Reveal>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Mine d={d} onSaved={load} />
        <div className="card space-y-3 p-6 text-sm">
          <h2 className="font-display text-2xl">{t("pts.how")}</h2>
          <ul className="space-y-2">
            {(d?.sources ?? []).map((s) => (
              <li key={s.name} className="flex justify-between gap-3">
                <span>{s.name}</span>
                <span className="num text-gold">{t("pts.rate", { n: fmt(s.pointsPerUnitPerDay, 0, locale) })}</span>
              </li>
            ))}
          </ul>
          {d?.referral && d.referral.bonusBps > 0 && (
            <p className="text-mute">{t("pts.refRule", { p: d.referral.bonusBps / 100, c: fmt(d.referral.maxBonusPoints, 0, locale) })}</p>
          )}
          <p className="text-mute">{t("pts.excluded")}</p>
          {d && (
            <div className="grid grid-cols-2 gap-3 border-t border-line pt-3">
              <div>
                <div className="text-xs text-mute">{t("pts.total")}</div>
                <div className="num text-lg font-semibold">{fmt(d.totalPoints, 0, locale)}</div>
              </div>
              <div>
                <div className="text-xs text-mute">{t("pts.wallets")}</div>
                <div className="num text-lg font-semibold">{fmt(d.accounts, 0, locale)}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h2 className="font-display text-2xl">{t("pts.leaderboard")}</h2>
          {d && <span className="num text-xs text-mute">{t("pts.updated", { n: d.block, t: ago(now - d.asOf, lang) })}</span>}
        </div>
        {d === undefined ? (
          <Skeleton className="h-40 w-full" />
        ) : !d ? (
          <p className="px-5 py-8 text-center text-mute">{t("pts.noData")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-mute">
                <tr>
                  <th className="px-5 py-2 font-normal">#</th>
                  <th className="px-2 py-2 font-normal">{t("pts.wallet")}</th>
                  <th className="px-2 py-2 text-right font-normal">{t("pts.base")}</th>
                  <th className="px-2 py-2 text-right font-normal">{t("pts.bonus")}</th>
                  <th className="px-5 py-2 text-right font-normal">{t("pts.total")}</th>
                </tr>
              </thead>
              <tbody>
                {d.leaderboard.length === 0 && (
                  <tr className="border-t border-line/50">
                    <td colSpan={5} className="px-5 py-8 text-center text-mute">
                      {t("pts.empty")}{" "}
                      <Link href="/app" className="text-gold underline">
                        {t("pts.emptyCta")}
                      </Link>
                    </td>
                  </tr>
                )}
                {d.leaderboard.map((r) => (
                  <tr key={r.address} className={`border-t border-line/50 ${r.address === address ? "bg-gold/10" : ""}`}>
                    <td className="num px-5 py-2 text-mute">{r.rank}</td>
                    <td className="px-2 py-2">
                      <a href={explorerAddress(r.address)} target="_blank" rel="noreferrer" className="num font-mono text-xs hover:text-gold">
                        {short(r.address)}
                      </a>
                    </td>
                    <td className="num px-2 py-2 text-right">{fmt(r.base, 0, locale)}</td>
                    <td className="num px-2 py-2 text-right text-mute">{r.referralBonus ? fmt(r.referralBonus, 0, locale) : "—"}</td>
                    <td className="num px-5 py-2 text-right font-semibold">{fmt(r.points, 0, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Mine({ d, onSaved }: { d: Data | null | undefined; onSaved: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { address } = useWallet();
  const [onchainRef, setOnchainRef] = useState<Address | null | undefined>(undefined);
  const [invite, setInvite] = useState<Address | null>(null);
  const [copied, setCopied] = useState(false);

  const loadRef = useCallback(async () => {
    if (!address || !ADDR.referrals) return setOnchainRef(undefined);
    const r = await browserClient().readContract({ address: ADDR.referrals, abi: referralsAbi, functionName: "referrerOf", args: [address] });
    setOnchainRef(r === zeroAddress ? null : r);
  }, [address]);
  const tx = useTx(() => {
    loadRef();
    onSaved();
  });

  useEffect(() => {
    setInvite(storedReferral());
    loadRef().catch(() => {});
  }, [loadRef]);

  if (!address)
    return (
      <div className="card flex flex-col items-start gap-4 p-6">
        <h2 className="font-display text-2xl">{t("pts.yours")}</h2>
        <p className="text-sm text-mute">{t("pts.connect")}</p>
        <ConnectButton />
      </div>
    );

  const me = d?.me;
  const base = typeof window === "undefined" ? SITE_URL : window.location.origin;
  const link = `${base}/?ref=${address}`;
  const canSave = ADDR.referrals && onchainRef === null && invite && invite !== address;

  return (
    <div className="card space-y-4 p-6">
      <h2 className="font-display text-2xl">{t("pts.yours")}</h2>
      {me ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div className="gold-text num text-4xl font-bold">{fmt(me.points, 0, locale)}</div>
            <div className="text-right text-sm text-mute">
              {t("pts.rank")} <span className="num text-paper">#{me.rank}</span>
            </div>
          </div>
          <dl className="space-y-1 text-sm">
            {Object.entries(me.bySource).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-mute">{k}</dt>
                <dd className="num">{fmt(v, 0, locale)}</dd>
              </div>
            ))}
            <div className="flex justify-between">
              <dt className="text-mute">{t("pts.bonus")}</dt>
              <dd className="num">{fmt(me.referralBonus, 0, locale)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mute">{t("pts.invites")}</dt>
              <dd className="num">{me.invites}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="text-sm text-mute">
          {t("pts.none")}{" "}
          <Link href="/app" className="text-gold underline">
            {t("hero.mint")}
          </Link>
        </p>
      )}

      {onchainRef && <p className="text-sm text-mute">{t("pts.invitedBy", { a: short(onchainRef) })}</p>}
      {canSave && (
        <div className="space-y-2 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
          <p>{t("pts.saveRef", { a: short(invite!) })}</p>
          <button
            className="btn btn-gold !py-1.5 text-sm"
            disabled={tx.busy}
            onClick={() =>
              tx.run((w, account) => w.writeContract({ address: ADDR.referrals!, abi: referralsAbi, functionName: "setReferrer", args: [invite!], account, chain: w.chain }))
            }
          >
            {t("pts.saveBtn")}
          </button>
          {tx.msg && (
            <p className={tx.ok === false ? "text-bad" : "text-mute"}>
              {tx.msg}{" "}
              {tx.hash && (
                <a className="text-gold underline" href={explorerTx(tx.hash)} target="_blank" rel="noreferrer">
                  {t("tx.view")}
                </a>
              )}
            </p>
          )}
        </div>
      )}

      <div className="space-y-1">
        <div className="text-xs text-mute">{t("pts.link")}</div>
        <div className="flex gap-2">
          <input readOnly value={link} className="input num !py-2 !text-xs" aria-label={t("pts.link")} onFocus={(e) => e.target.select()} />
          <button
            className="btn btn-ghost !py-2 text-xs"
            onClick={() => {
              navigator.clipboard?.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? t("contracts.copied") : t("contracts.copy")}
          </button>
        </div>
      </div>
    </div>
  );
}
