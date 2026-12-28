"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { formatUnits } from "viem";
import { Coin, useGoldUnit } from "@/components/chrome";
import { Icon, RingIcon } from "@/components/icons";
import { CountUp, EASE, HoverCard, Press, Reveal, Skeleton, Stagger } from "@/components/motion";
import { Action, AmountField, Stat, Status, TokenPill } from "@/components/ui";
import { vaultAbi } from "@/lib/abi";
import { parse, useBalances } from "@/lib/balances";
import { ADDR, DEPLOYED, GOLD_DECIMALS } from "@/lib/config";
import { fmt, usd } from "@/lib/format";
import { useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";
import { ensureAllowance, useTx } from "@/lib/tx";
import { stApy7d, useHistory, useNow } from "@/lib/useHistory";

export function Earn() {
  const t = useT();
  const locale = useLocale();
  const { b, reload } = useBalances();
  const { live } = useLive();
  const h = useHistory();
  const now = useNow(10_000);
  const g = useGoldUnit();
  const [mode, setMode] = useState<"in" | "out" | null>(null);
  const [v, setV] = useState("");
  const tx = useTx(() => (setV(""), reload()));
  if (!DEPLOYED) return <p className="card p-6 text-mute">{t("notDeployed")}</p>;

  // deposits are LGOLD; withdrawals are stLGOLD shares (12 decimals: 6 + offset 6)
  const shareDec = GOLD_DECIMALS + 6;
  const amt = parse(v, mode === "out" ? shareDec : GOLD_DECIMALS);
  const bal = mode === "out" ? b?.st : b?.lgold;
  const mine = Number(formatUnits(b?.stAssets ?? 0n, GOLD_DECIMALS));
  const apy = stApy7d(live, h, now);
  const price = live?.goldUsd ?? NaN;

  return (
    <div className="space-y-6">
      <Reveal className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl md:text-5xl">{t("earn2.title")}</h1>
          <p className="mt-2 text-mute">{t("earn2.sub")}</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-mute">{t("earn2.tvl")}</div>
          <div className="font-display gold-text text-3xl">{live ? <CountUp value={live.vaultAssets * price} format={(n) => usd(n, locale)} /> : <Skeleton className="h-8 w-32" />}</div>
        </div>
      </Reveal>

      <Reveal delay={0.05} className="card p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <Coin size={96} />
          <div>
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("earn2.yours")}</div>
            <div className="font-display mt-1 text-5xl md:text-6xl">
              {b ? <CountUp value={mine * g.factor} format={(n) => fmt(n, Math.max(4, g.digits), locale)} /> : "—"} <span className="text-xl text-gold">{g.label}</span>
            </div>
            <div className="num mt-1 text-mute">≈ {b && live ? usd(mine * price, locale) : "—"}</div>
          </div>
        </div>
        <div className="mt-7 grid gap-6 border-t border-white/8 pt-7 md:grid-cols-[1fr_1fr_1.1fr] md:divide-x md:divide-white/8">
          <div>
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("earn2.apy")}</div>
            <div className="font-display gold-text mt-1 text-5xl">{apy === null ? <Skeleton className="h-12 w-28" /> : <CountUp value={apy} format={(n) => `${fmt(n, 2, locale)}%`} />}</div>
            <div className="mt-1 text-xs text-mute">{t("earn2.apyNote")}</div>
          </div>
          <div className="md:pl-6">
            <div className="text-xs tracking-[0.16em] text-mute uppercase">{t("earn2.shares")}</div>
            <div className="font-display mt-1 text-4xl">{b ? fmt(Number(formatUnits(b.st, shareDec)), 4, locale) : "—"}</div>
            <div className="mt-1 text-xs text-mute">stLGOLD</div>
          </div>
          <div className="md:pl-6">
            <div className="mb-3 text-xs tracking-[0.16em] text-mute uppercase">{t("stake2.choose")}</div>
            <div className="space-y-2.5">
              <Press className="btn btn-gold w-full justify-between !py-3.5 tracking-[0.08em] uppercase" onClick={() => (setMode("in"), setV(""), tx.reset())} aria-pressed={mode === "in"}>
                {t("earn.deposit")} <Icon name="arrow" size={17} className="-rotate-45" />
              </Press>
              <Press className={`btn btn-ghost w-full justify-between !py-3.5 tracking-[0.08em] uppercase ${mode === "out" ? "!border-gold/60" : ""}`} onClick={() => (setMode("out"), setV(""), tx.reset())} aria-pressed={mode === "out"}>
                {t("earn.withdraw")} <Icon name="arrow" size={17} className="rotate-90" />
              </Press>
            </div>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {mode && (
            <motion.div key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.45, ease: EASE }} className="mt-7 grid gap-4 md:grid-cols-[1.4fr_1fr] md:items-end">
              <AmountField
                label={mode === "in" ? t("earn.deposit") : t("earn.withdraw")}
                value={v}
                onChange={(x) => (setV(x), tx.reset())}
                balance={bal}
                decimals={mode === "in" ? GOLD_DECIMALS : shareDec}
                token={<TokenPill symbol={mode === "in" ? "LGOLD" : "stLGOLD"} />}
              />
              <div className="space-y-2">
                <Action
                  busy={tx.busy}
                  disabled={amt === 0n || (bal !== undefined && amt > bal)}
                  onClick={() =>
                    tx.run(async (w, account) => {
                      const st = ADDR.stLgold!;
                      if (mode === "in") {
                        await ensureAllowance(w, account, ADDR.lgold!, st, amt);
                        return w.writeContract({ address: st, abi: vaultAbi, functionName: "deposit", args: [amt, account], account, chain: w.chain });
                      }
                      return w.writeContract({ address: st, abi: vaultAbi, functionName: "redeem", args: [amt, account, account], account, chain: w.chain });
                    })
                  }
                >
                  {mode === "in" ? t("earn.deposit") : t("earn.withdraw")}
                </Action>
                <Status s={tx} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Reveal>

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HoverCard>
          <Stat label={t("earn2.total")} icon={<RingIcon name="bars" />} foot={live ? `≈ ${usd(live.vaultAssets * price, locale)}` : " "}>
            {live ? <CountUp value={live.vaultAssets * g.factor} format={(n) => `${fmt(n, 2, locale)} ${g.label}`} /> : <Skeleton className="h-9 w-28" />}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("earn2.rate")} icon={<RingIcon name="trend" />} foot={t("earn2.rateNote")}>
            {live ? fmt(live.stRate, 6, locale) : <Skeleton className="h-9 w-28" />}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("earn2.feeShare")} icon={<RingIcon name="coins" />} foot={t("earn2.feeShareNote")}>
            {live ? `${fmt(live.split.vault / 100, 0, locale)}%` : <Skeleton className="h-9 w-16" />}
          </Stat>
        </HoverCard>
        <HoverCard>
          <Stat label={t("earn2.unlock")} icon={<RingIcon name="clock" />} foot={t("earn2.unlockNote")}>
            7 {t("earn2.days")}
          </Stat>
        </HoverCard>
      </Stagger>
    </div>
  );
}
