"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatUnits, type Address } from "viem";
import { Coin, Gold, Logo } from "@/components/chrome";
import { Icon } from "@/components/icons";
import { EASE, Reveal } from "@/components/motion";
import { Action, AmountField, Line, LiveTag, Seg, Status, TokenPill, TokenSelect } from "@/components/ui";
import { lgoldAbi, zapAbi } from "@/lib/abi";
import { parse, useBalances } from "@/lib/balances";
import { browserClient } from "@/lib/chain";
import { ADDR, DEPLOYED, GOLD_DECIMALS, USDT_DECIMALS } from "@/lib/config";
import { fmt, pct, usd } from "@/lib/format";
import { prices, useLive } from "@/lib/live";
import { useLocale, useT } from "@/lib/prefs";
import { ensureAllowance, useTx } from "@/lib/tx";

const PAY = ["XAUt0", "ETH", "USDT0"] as const;
type Pay = (typeof PAY)[number];
const SLIPPAGES = [0.3, 0.5, 1];
/** Above this price impact the app won't send the zap at all (env NEXT_PUBLIC_MAX_IMPACT_PCT, default 10). */
const MAX_IMPACT_PCT = Number(process.env.NEXT_PUBLIC_MAX_IMPACT_PCT || 10);

export function Mint() {
  const t = useT();
  const locale = useLocale();
  const params = useSearchParams();
  const [mode, setMode] = useState<"mint" | "redeem">(params.get("mode") === "redeem" ? "redeem" : "mint");
  const [pay, setPay] = useState<Pay>((PAY as readonly string[]).includes(params.get("pay") ?? "") ? (params.get("pay") as Pay) : "XAUt0");
  const [v, setV] = useState("");
  const [stake, setStake] = useState(false);
  const [slip, setSlip] = useState(0.5);
  const [quote, setQuote] = useState<{ out: bigint; impact: number } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [qErr, setQErr] = useState<string | null>(null);
  const { b, reload } = useBalances();
  const { live } = useLive();
  const tx = useTx(() => (setV(""), reload()));

  const zap = mode === "mint" && pay !== "XAUt0";
  const feeBps = (mode === "mint" ? live?.mintFeeBps : live?.redeemFeeBps) ?? 0;
  const dec = mode === "redeem" ? GOLD_DECIMALS : pay === "ETH" ? 18 : pay === "USDT0" ? USDT_DECIMALS : GOLD_DECIMALS;
  const amt = parse(v, dec);
  const inSym = mode === "redeem" ? "LGOLD" : pay;
  const outSym = mode === "redeem" ? "XAUt0" : stake && zap ? "stLGOLD" : "LGOLD";
  const bal = mode === "redeem" ? b?.lgold : pay === "ETH" ? b?.eth : pay === "USDT0" ? b?.usdt : b?.xaut;
  const pools = useMemo<Address[]>(() => (pay === "ETH" ? [ADDR.poolEth, ADDR.poolGold] : [ADDR.poolGold]), [pay]);
  const tokenIn = pay === "ETH" ? ADDR.weth : ADDR.usdt0;

  // direct mint/redeem: amount minus fee; zap: on-chain quote
  const direct = amt - (amt * BigInt(feeBps)) / 10_000n;
  const out = zap ? (quote?.out ?? 0n) : direct;
  const outOz = Number(formatUnits(out, GOLD_DECIMALS));
  const inUsd = !live
    ? NaN
    : mode === "redeem" || pay === "XAUt0"
      ? Number(formatUnits(amt, GOLD_DECIMALS)) * live.goldUsd
      : pay === "ETH"
        ? Number(formatUnits(amt, 18)) * live.ethUsd
        : Number(formatUnits(amt, 6));

  useEffect(() => {
    setQuote(null);
    setQErr(null);
    if (!zap || amt === 0n || !ADDR.zap) return;
    let alive = true;
    setQuoting(true);
    const id = setTimeout(async () => {
      try {
        const c = browserClient();
        const [{ result }, p] = await Promise.all([
          c.simulateContract({ address: ADDR.zap!, abi: zapAbi, functionName: "quote", args: [tokenIn, amt, pools] }),
          prices(),
        ]);
        // Impact = pool fees + slippage through the pools. The mint fee is shown separately, so it is added back.
        const usdIn = pay === "ETH" ? Number(formatUnits(amt, 18)) * p.ethUsd : Number(formatUnits(amt, 6));
        const spotOz = usdIn / p.goldUsd;
        const gotOz = Number(formatUnits(result, GOLD_DECIMALS)) / (1 - feeBps / 10_000);
        if (alive) setQuote({ out: result, impact: spotOz > 0 ? Math.max(0, (1 - gotOz / spotOz) * 100) : 0 });
      } catch (e) {
        if (alive) setQErr(String((e as { shortMessage?: string }).shortMessage ?? e).split("\n")[0]);
      } finally {
        if (alive) setQuoting(false);
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [zap, amt, tokenIn, pools, pay, feeBps]);

  const minOut = quote ? (quote.out * BigInt(Math.round((100 - slip) * 100))) / 10_000n : 0n;
  const tooMuch = bal !== undefined && amt > bal;
  const high = zap && (quote?.impact ?? 0) > 1;
  const blocked = zap && (quote?.impact ?? 0) > MAX_IMPACT_PCT;
  const paused = (mode === "mint" && live?.mintPaused) || (mode === "redeem" && live?.redeemPaused);
  const change = (x: string) => (setV(x), tx.reset());

  const submit = () =>
    tx.run(async (w, account) => {
      const lg = ADDR.lgold!;
      if (mode === "redeem") return w.writeContract({ address: lg, abi: lgoldAbi, functionName: "redeem", args: [amt, account], account, chain: w.chain });
      if (pay === "XAUt0") {
        await ensureAllowance(w, account, ADDR.backing, lg, amt);
        return w.writeContract({ address: lg, abi: lgoldAbi, functionName: "mint", args: [amt, account], account, chain: w.chain });
      }
      if (pay === "ETH")
        return w.writeContract({ address: ADDR.zap!, abi: zapAbi, functionName: "zapETH", args: [pools, minOut, stake, account], value: amt, account, chain: w.chain });
      await ensureAllowance(w, account, ADDR.usdt0, ADDR.zap!, amt);
      return w.writeContract({ address: ADDR.zap!, abi: zapAbi, functionName: "zap", args: [ADDR.usdt0, amt, pools, minOut, stake, account], account, chain: w.chain });
    });

  if (!DEPLOYED) return <p className="card mx-auto max-w-xl p-6 text-mute">{t("notDeployed")}</p>;

  return (
    <Reveal className="mx-auto max-w-[580px]">
      <div className="card p-5 sm:p-8">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo size={40} />
          <div className="font-display mt-3 text-3xl tracking-[0.22em]">LUSTRE</div>
          <div className="mt-1 text-[0.65rem] tracking-[0.32em] text-gold uppercase">{t("mint.tag")}</div>
        </div>

        <Seg
          className="mb-5"
          value={mode}
          onChange={(m) => (setMode(m), setV(""), tx.reset())}
          options={[
            { id: "mint", label: t("tab.mint") },
            { id: "redeem", label: t("tab.redeem") },
          ]}
        />

        {paused && <p className="mb-4 rounded-xl border border-gold/30 bg-gold/8 p-3 text-sm text-gold-2">{t(mode === "mint" ? "warn.mintPaused" : "warn.redeemPaused", { t: new Date((live?.redeemPausedUntil ?? 0) * 1000).toLocaleString(locale) })}</p>}

        <div className="space-y-3">
          <AmountField
            label={t("mint.pay")}
            value={v}
            onChange={change}
            balance={bal}
            decimals={dec}
            token={mode === "mint" ? <TokenSelect value={pay} options={PAY} onChange={(p) => (setPay(p), setV(""), tx.reset())} /> : <TokenPill symbol="LGOLD" />}
            foot={
              <>
                <span className="num">≈ {Number.isFinite(inUsd) ? usd(inUsd, locale) : "—"}</span>
                <LiveTag>{t("mint.livePrice")}</LiveTag>
              </>
            }
          />
          <div className="relative z-10 -my-1 flex justify-center">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-ink-2 text-gold">
              <Icon name="arrow" size={16} className="rotate-90" />
            </span>
          </div>
          <div className="field flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 text-[0.7rem] tracking-[0.14em] text-mute uppercase">
                {t("mint.receive")} · {outSym}
              </div>
              <div className="num font-display truncate text-[1.9rem] leading-tight">
                {zap && quoting ? <span className="text-mute">…</span> : fmt(outOz, outOz > 0 && outOz < 1 ? 6 : 4, locale)}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
                <span className="num">{live ? `1 LGOLD = 1 oz = ${usd(live.goldUsd, locale)}` : "—"}</span>
                <LiveTag>{t("mint.liveConv")}</LiveTag>
              </div>
            </div>
            {mode === "redeem" ? <TokenPill symbol="XAUt0" /> : <Coin size={58} />}
          </div>
        </div>

        {zap && (
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" checked={stake} onChange={(e) => setStake(e.target.checked)} className="h-4 w-4 accent-[#e6b84f]" />
            {t("buy.stake")}
          </label>
        )}

        <AnimatePresence initial={false}>
          {amt > 0n && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-2 rounded-2xl border border-white/6 bg-black/20 p-4">
                <Line k={t("f.fee")} v={pct(feeBps)} />
                {!zap && <Line k={t("f.youGet")} v={<Gold oz={outOz} digits={6} />} />}
                {zap && qErr && <p className="text-sm text-bad">{qErr}</p>}
                {zap && quote && (
                  <>
                    <Line k={t("buy.impact")} v={<span className={high ? "text-gold" : ""}>{fmt(quote.impact, 2, locale)}%</span>} />
                    <Line
                      k={t("f.minReceived")}
                      v={
                        <span className="flex items-center justify-end gap-2">
                          <Gold oz={Number(formatUnits(minOut, GOLD_DECIMALS))} digits={6} />
                          <select value={slip} onChange={(e) => setSlip(Number(e.target.value))} className="rounded border border-line bg-ink-2 px-1 text-xs" aria-label="slippage">
                            {SLIPPAGES.map((s) => (
                              <option key={s} value={s}>
                                {s}%
                              </option>
                            ))}
                          </select>
                        </span>
                      }
                    />
                  </>
                )}
              </div>
              {high && (
                <p className="mt-3 rounded-xl border border-gold/30 bg-gold/8 p-3 text-sm text-gold-2">
                  {t("buy.impactWarn")} {blocked && t("buy.impactBlock", { p: MAX_IMPACT_PCT })}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-5 space-y-3">
          <Action busy={tx.busy} disabled={amt === 0n || tooMuch || !!paused || (zap && (!quote || quote.out === 0n || blocked))} onClick={submit}>
            <Icon name="coins" size={18} /> {mode === "mint" ? t("mint.btn2", { s: outSym }) : t("redeem.btn")}
          </Action>
          <Status s={tx} />
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-mute">
          <Icon name="shield" size={17} /> {t("mint.foot")}
        </p>
      </div>
    </Reveal>
  );
}
