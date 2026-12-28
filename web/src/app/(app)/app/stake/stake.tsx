"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { formatUnits, type Address } from "viem";
import { Coin } from "@/components/chrome";
import { Icon, RingIcon } from "@/components/icons";
import { CountUp, EASE, HoverCard, Press, Reveal, Skeleton, Stagger } from "@/components/motion";
import { Action, AmountField, Stat, Status, TokenPill } from "@/components/ui";
import { stakingAbi } from "@/lib/abi";
import { parse, useBalances } from "@/lib/balances";
import { ADDR, GOLD_DECIMALS, USDT_DECIMALS } from "@/lib/config";
import { fmt, fmtCompact, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";
import { ensureAllowance, useTx } from "@/lib/tx";
import { useNow } from "@/lib/useHistory";

const REWARD_PERIOD = 7 * 86400;

export function Stake() {
  const t = useT();
  const locale = useLocale();
  const { b, reload } = useBalances();
  const { live } = useLive();
  const now = useNow(30_000) / 1000;
  const [mode, setMode] = useState<"in" | "out" | null>(null);
  const [v, setV] = useState("");
  const tx = useTx(() => (setV(""), reload()));
  const staking = ADDR.staking;

  if (!staking || !ADDR.lstr)
    return (
      <div className="space-y-6">
        <Reveal>
          <h1 className="font-display text-4xl md:text-5xl">{t("stake2.title")}</h1>
          <p className="mt-2 text-mute">{t("stake2.sub")}</p>
        </Reveal>
        <Reveal delay={0.05} className="card flex flex-col items-start gap-5 p-8 md:flex-row md:items-center">
          <RingIcon name="clock" size={56} />
          <div className="flex-1">
            <h2 className="font-display text-2xl">{t("stake2.notYet")}</h2>
            <p className="mt-1 text-mute">{t("stake2.notYetD")}</p>
          </div>
          <Link href="/lstr" className="btn btn-outline">
            $LSTR <Icon name="arrow" size={16} />
          </Link>
        </Reveal>
      </div>
    );

  const amt = parse(v, 18);
  const bal = mode === "out" ? b?.staked : b?.lstr;
  const cd = b?.cooldown;
  const staked = Number(formatUnits(b?.staked ?? 0n, 18));
  const tokenOf = (tk: Address) => (tk.toLowerCase() === ADDR.lgold?.toLowerCase() ? "LGOLD" : tk.toLowerCase() === ADDR.usdt0.toLowerCase() ? "USDT0" : tk.slice(0, 8));
  const decOf = (tk: Address) => (tokenOf(tk) === "LGOLD" ? GOLD_DECIMALS : tokenOf(tk) === "USDT0" ? USDT_DECIMALS : 18);
  const rewards = (b?.earned ?? []).map((e) => ({ sym: tokenOf(e.token), v: Number(formatUnits(e.amount, decOf(e.token))) }));
  const rewardsUsd = rewards.reduce((s, r) => s + (r.sym === "LGOLD" ? r.v * (live?.goldUsd ?? 0) : r.sym === "USDT0" ? r.v : 0), 0);
  const hasRewards = (b?.earned ?? []).some((e) => e.amount > 0n);
  const periodLeft = live?.rewardEnds ? Math.max(0, live.rewardEnds - now) : 0;
  const periodPct = live?.rewardEnds ? Math.min(100, ((REWARD_PERIOD - periodLeft) / REWARD_PERIOD) * 100) : 0;

  return (
    <div className="space-y-6">
      <Reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl">{t("stake2.title")}</h1>
          <p className="mt-2 text-mute">{t("stake2.sub")}</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-mute">{t("stake2.totalStaked")}</div>
          <div className="font-display gold-text text-3xl">{live ? <CountUp value={live.stakedLstr} format={(n) => `${fmtCompact(n, locale)} LSTR`} /> : <Skeleton className="h-8 w-32" />}</div>
        </div>
      </Reveal>

      <Reveal delay={0.05} className="card p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <span className="grid h-24 w-24 shrink-0 place-items-center rounded-full border border-gold/50 text-gold">
            <Icon name="star" size={46} />
          </span>
          <div>
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("stake2.balance")}</div>
            <div className="font-display mt-1 text-5xl md:text-6xl">
              {b ? <CountUp value={staked} format={(n) => fmt(n, 2, locale)} /> : "—"} <span className="text-xl text-gold">LSTR</span>
            </div>
            <div className="num mt-1 text-mute">
              {t("stake.votes")}: {b ? fmt(Number(formatUnits(b.votes, 18)), 2, locale) : "—"}
            </div>
          </div>
        </div>
        <div className="mt-7 grid gap-6 border-t border-white/8 pt-7 md:grid-cols-[1fr_1fr_1.1fr] md:divide-x md:divide-white/8">
          <div>
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("stake2.share")}</div>
            <div className="font-display gold-text mt-1 text-5xl">{live ? `${fmt(live.split.staking / 100, 0, locale)}%` : <Skeleton className="h-12 w-20" />}</div>
            <div className="mt-1 text-xs text-mute">{t("stake2.shareNote")}</div>
          </div>
          <div className="md:pl-6">
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("stake2.claimable")}</div>
            <div className="mt-1 space-y-1">
              {rewards.length ? (
                rewards.map((r) => (
                  <div key={r.sym} className="font-display text-2xl">
                    {fmt(r.v, r.sym === "LGOLD" ? 6 : 2, locale)} <span className="text-base text-gold">{r.sym}</span>
                  </div>
                ))
              ) : (
                <div className="font-display text-2xl">—</div>
              )}
            </div>
            <div className="num mt-1 text-xs text-mute">≈ {usd(rewardsUsd, locale)}</div>
            <Press
              className="btn btn-ghost mt-3 !px-4 !py-2 text-sm"
              disabled={tx.busy || !hasRewards}
              onClick={() => tx.run((w, account) => w.writeContract({ address: staking, abi: stakingAbi, functionName: "claim", account, chain: w.chain }))}
            >
              {t("stake.claim")}
            </Press>
          </div>
          <div className="md:pl-6">
            <div className="mb-3 text-xs tracking-[0.16em] text-mute uppercase">{t("stake2.choose")}</div>
            <div className="space-y-2.5">
              <Press className="btn btn-gold w-full justify-between !py-3.5 tracking-[0.08em] uppercase" onClick={() => (setMode("in"), setV(""), tx.reset())} aria-pressed={mode === "in"}>
                {t("stake.btn")} <Icon name="arrow" size={17} className="-rotate-45" />
              </Press>
              <Press className={`btn btn-ghost w-full justify-between !py-3.5 tracking-[0.08em] uppercase ${mode === "out" ? "!border-gold/60" : ""}`} onClick={() => (setMode("out"), setV(""), tx.reset())} aria-pressed={mode === "out"}>
                {t("stake2.unstake")} <Icon name="arrow" size={17} className="rotate-90" />
              </Press>
            </div>
          </div>
        </div>

        {cd && cd.amount > 0n && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-gold/5 p-4 text-sm">
            <span>
              {cd.readyAt > now
                ? t("stake.cooling", { a: fmt(Number(formatUnits(cd.amount, 18)), 2, locale), t: new Date(cd.readyAt * 1000).toLocaleString(locale) })
                : t("stake.ready", { a: fmt(Number(formatUnits(cd.amount, 18)), 2, locale) })}
            </span>
            <Press
              className="btn btn-outline !py-2 text-sm"
              disabled={tx.busy || cd.readyAt > now}
              onClick={() => tx.run((w, account) => w.writeContract({ address: staking, abi: stakingAbi, functionName: "withdraw", account, chain: w.chain }))}
            >
              {t("stake.withdraw")}
            </Press>
          </div>
        )}

        <AnimatePresence initial={false}>
          {mode && (
            <motion.div key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.45, ease: EASE }} className="mt-7 grid gap-4 md:grid-cols-[1.4fr_1fr] md:items-end">
              <AmountField label={mode === "in" ? t("stake.btn") : t("stake2.unstake")} value={v} onChange={(x) => (setV(x), tx.reset())} balance={bal} decimals={18} token={<TokenPill symbol="LSTR" />} foot={mode === "out" ? t("stake2.cooldownNote") : undefined} />
              <div className="space-y-2">
                <Action
                  busy={tx.busy}
                  disabled={amt === 0n || (bal !== undefined && amt > bal)}
                  onClick={() =>
                    tx.run(async (w, account) => {
                      if (mode === "in") {
                        await ensureAllowance(w, account, ADDR.lstr!, staking, amt);
                        return w.writeContract({ address: staking, abi: stakingAbi, functionName: "stake", args: [amt], account, chain: w.chain });
                      }
                      return w.writeContract({ address: staking, abi: stakingAbi, functionName: "startCooldown", args: [amt], account, chain: w.chain });
                    })
                  }
                >
                  {mode === "in" ? t("stake.btn") : t("stake.cooldown")}
                </Action>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="mt-3">
          <Status s={tx} />
        </div>
      </Reveal>

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HoverCard>
          <Stat label={t("stake2.totalStaked")} icon={<RingIcon name="chart" />} foot={live?.lstrSupply ? t("stake2.ofSupply", { p: fmt((live.stakedLstr / live.lstrSupply) * 100, 2, locale) }) : " "}>
            {live ? <CountUp value={live.stakedLstr} format={(n) => fmtCompact(n, locale)} /> : <Skeleton className="h-9 w-24" />} <span className="text-base text-gold">LSTR</span>
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("stake2.paidIn")} icon={<RingIcon name="coins" />} foot={t("stake2.paidInNote")}>
            LGOLD · USDT0
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat
            label={t("stake2.period")}
            icon={<RingIcon name="clock" />}
            foot={
              <div className="space-y-2">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-gold-3 to-gold" initial={{ width: 0 }} animate={{ width: `${periodPct}%` }} transition={{ duration: 1.1, ease: EASE }} />
                </div>
                <div>{live?.rewardEnds ? (periodLeft > 0 ? t("stake2.endsIn", { d: fmt(periodLeft / 86400, 1, locale) }) : t("stake2.periodDone")) : t("stake2.noPeriod")}</div>
              </div>
            }
          >
            {live?.rewardEnds ? `${fmt(periodPct, 1, locale)}%` : "—"}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("stake2.cooldown")} icon={<RingIcon name="shield" />} foot={t("stake2.cooldownNote")}>
            7 {t("earn2.days")}
          </Stat>
        </HoverCard>
      </Stagger>
    </div>
  );
}
