"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatUnits, parseUnits, type Address } from "viem";
import { ConnectButton, Gold } from "@/components/chrome";
import { erc20Abi, lgoldAbi, stakingAbi, vaultAbi, zapAbi } from "@/lib/abi";
import { browserClient } from "@/lib/chain";
import { ADDR, DEPLOYED, explorerTx, GOLD_DECIMALS, USDT_DECIMALS } from "@/lib/config";
import type { Key } from "@/lib/dict";
import { fmt, pct } from "@/lib/format";
import { prices, useLive } from "@/lib/live";
import { useLocale, usePrefs, useT } from "@/lib/prefs";
import { ensureAllowance, useTx, type TxState } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

type Tab = "mint" | "redeem" | "buy" | "earn" | "stake";
const TABS: { id: Tab; k: Key }[] = [
  { id: "mint", k: "tab.mint" },
  { id: "redeem", k: "tab.redeem" },
  { id: "buy", k: "tab.buy" },
  { id: "earn", k: "tab.earn" },
  { id: "stake", k: "tab.stake" },
];

type Balances = {
  eth: bigint;
  xaut: bigint;
  usdt: bigint;
  lgold: bigint;
  st: bigint;
  stAssets: bigint;
  lstr: bigint;
  staked: bigint;
  votes: bigint;
  cooldown: { amount: bigint; readyAt: number };
  earned: { token: Address; amount: bigint }[];
};

function useBalances(address: Address | null) {
  const [b, setB] = useState<Balances | null>(null);
  const load = useCallback(async () => {
    if (!address || !DEPLOYED) return setB(null);
    const c = browserClient();
    const bal = (token: Address | null) =>
      token ? c.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [address] }) : Promise.resolve(0n);
    const [eth, xaut, usdt, lgold, st, lstr, staked] = await Promise.all([
      c.getBalance({ address }),
      bal(ADDR.backing),
      bal(ADDR.usdt0),
      bal(ADDR.lgold),
      bal(ADDR.stLgold),
      bal(ADDR.lstr),
      bal(ADDR.staking),
    ]);
    const stAssets = st > 0n ? await c.readContract({ address: ADDR.stLgold!, abi: vaultAbi, functionName: "convertToAssets", args: [st] }) : 0n;
    let votes = 0n;
    let cooldown = { amount: 0n, readyAt: 0 };
    const earned: Balances["earned"] = [];
    if (ADDR.staking) {
      const s = ADDR.staking;
      const [v, cd, n] = await Promise.all([
        c.readContract({ address: s, abi: stakingAbi, functionName: "getVotes", args: [address] }),
        c.readContract({ address: s, abi: stakingAbi, functionName: "cooldowns", args: [address] }),
        c.readContract({ address: s, abi: stakingAbi, functionName: "rewardTokenCount" }),
      ]);
      votes = v;
      cooldown = { amount: cd[0], readyAt: Number(cd[1]) };
      const tokens = await Promise.all(Array.from({ length: Number(n) }, (_, i) => c.readContract({ address: s, abi: stakingAbi, functionName: "rewardTokens", args: [BigInt(i)] })));
      const amounts = await Promise.all(tokens.map((tk) => c.readContract({ address: s, abi: stakingAbi, functionName: "earned", args: [tk, address] })));
      tokens.forEach((token, i) => earned.push({ token, amount: amounts[i] }));
    }
    setB({ eth, xaut, usdt, lgold, st, stAssets, lstr, staked, votes, cooldown, earned });
  }, [address]);
  useEffect(() => {
    load().catch(() => {});
    const id = setInterval(() => load().catch(() => {}), 20_000);
    return () => clearInterval(id);
  }, [load]);
  return { b, reload: load };
}

function parse(v: string, d: number): bigint {
  try {
    const s = v.trim().replace(/,/g, "");
    return s ? parseUnits(s as `${number}`, d) : 0n;
  } catch {
    return 0n;
  }
}

export function Trade() {
  const t = useT();
  const params = useSearchParams();
  const initial = (params.get("tab") as Tab) || "mint";
  const [tab, setTab] = useState<Tab>(TABS.some((x) => x.id === initial) ? initial : "mint");
  const { address } = useWallet();
  const { b, reload } = useBalances(address);
  const { live } = useLive();

  return (
    <div className="mx-auto max-w-[520px] py-12">
      <div className="mb-6 text-center">
        <div className="eyebrow">LGOLD · stLGOLD · LSTR</div>
        <h1 className="font-display mt-2 text-5xl">{t("app.title")}</h1>
      </div>
      <div className="seg mb-4 overflow-x-auto" role="tablist">
        {TABS.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => setTab(x.id)}>
            {t(x.k)}
          </button>
        ))}
      </div>
      {!DEPLOYED ? (
        <p className="card p-6 text-mute">{t("notDeployed")}</p>
      ) : (
        <div className="card p-5 sm:p-6">
          {live?.mintPaused && (tab === "mint" || tab === "buy") && <p className="mb-4 text-sm text-bad">{t("warn.mintPaused")}</p>}
          {live?.redeemPaused && tab === "redeem" && <p className="mb-4 text-sm text-bad">{t("warn.redeemPaused", { t: new Date(live.redeemPausedUntil * 1000).toLocaleString() })}</p>}
          {tab === "mint" && <MintRedeem mode="mint" b={b} feeBps={live?.mintFeeBps ?? 0} onDone={reload} />}
          {tab === "redeem" && <MintRedeem mode="redeem" b={b} feeBps={live?.redeemFeeBps ?? 0} onDone={reload} />}
          {tab === "buy" && <Buy b={b} feeBps={live?.mintFeeBps ?? 0} onDone={reload} />}
          {tab === "earn" && <Earn b={b} onDone={reload} />}
          {tab === "stake" && <Stake b={b} onDone={reload} />}
        </div>
      )}
    </div>
  );
}

function AmountInput({ value, onChange, balance, decimals, symbol }: { value: string; onChange: (v: string) => void; balance?: bigint; decimals: number; symbol: string }) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="field">
      <div className="mb-1 flex justify-between text-xs text-mute">
        <span>{t("f.amount")}</span>
        {balance !== undefined && (
          <span className="num">
            {t("f.balance")}: {fmt(Number(formatUnits(balance, decimals)), Math.min(decimals, 6), locale)}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <input className="num min-w-0 flex-1" inputMode="decimal" placeholder="0" value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ""))} aria-label={t("f.amount")} />
        {balance !== undefined && (
          <button className="rounded-full border border-gold/30 px-2.5 py-1 text-xs text-gold hover:bg-gold/10" onClick={() => onChange(formatUnits(balance, decimals))}>
            {t("f.max")}
          </button>
        )}
        <TokenPill symbol={symbol} />
      </div>
    </div>
  );
}

const TOKEN_DOT: Record<string, string> = {
  XAUt0: "linear-gradient(135deg,#f7dc8c,#c48d2c)",
  LGOLD: "linear-gradient(135deg,#fff1c2,#e6b84f)",
  stLGOLD: "linear-gradient(135deg,#e6b84f,#7b61ff)",
  LSTR: "linear-gradient(135deg,#a594ff,#5b3fd9)",
  ETH: "linear-gradient(135deg,#c9d1ff,#6272d8)",
  USDT0: "linear-gradient(135deg,#7fe3bf,#1f9e73)",
};

export function TokenPill({ symbol }: { symbol: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pr-3 pl-1.5 text-sm font-semibold">
      <span className="h-6 w-6 rounded-full" style={{ background: TOKEN_DOT[symbol] ?? "#555" }} />
      {symbol}
    </span>
  );
}

function Status({ s }: { s: TxState }) {
  const t = useT();
  if (!s.msg) return null;
  return (
    <p className={`text-sm ${s.ok === false ? "text-bad" : s.ok ? "text-good" : "text-mute"}`} role="status">
      {s.msg}{" "}
      {s.hash && (
        <a href={explorerTx(s.hash)} target="_blank" rel="noreferrer" className="text-gold underline">
          {t("tx.view")}
        </a>
      )}
    </p>
  );
}

function Action({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  const { address } = useWallet();
  if (!address)
    return (
      <div className="grid [&>*]:w-full">
        <ConnectButton big />
      </div>
    );
  return (
    <button className="btn btn-gold w-full !py-4 text-base" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

function Line({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-mute">{k}</span>
      <span className="num text-right">{v}</span>
    </div>
  );
}

function MintRedeem({ mode, b, feeBps, onDone }: { mode: "mint" | "redeem"; b: Balances | null; feeBps: number; onDone: () => void }) {
  const t = useT();
  const [v, setV] = useState("");
  const tx = useTx(() => (setV(""), onDone()));
  const amt = parse(v, GOLD_DECIMALS);
  const fee = (amt * BigInt(feeBps)) / 10_000n;
  const out = amt - fee;
  const bal = mode === "mint" ? b?.xaut : b?.lgold;
  const tooMuch = bal !== undefined && amt > bal;

  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">{t(mode === "mint" ? "mint.d" : "redeem.d")}</p>
      <AmountInput value={v} onChange={(x) => (setV(x), tx.reset())} balance={bal} decimals={GOLD_DECIMALS} symbol={mode === "mint" ? "XAUt0" : "LGOLD"} />
      <div className="space-y-2 rounded-2xl border border-white/6 bg-black/20 p-4">
        <Line k={t("f.fee")} v={`${pct(feeBps)} · ${fmt(Number(formatUnits(fee, GOLD_DECIMALS)), 6)}`} />
        <Line k={t("f.youGet")} v={<Gold oz={Number(formatUnits(out, GOLD_DECIMALS))} digits={6} />} />
      </div>
      <Action
        disabled={tx.busy || amt === 0n || tooMuch}
        onClick={() =>
          tx.run(async (w, account) => {
            const lg = ADDR.lgold!;
            if (mode === "mint") {
              await ensureAllowance(w, account, ADDR.backing, lg, amt);
              return w.writeContract({ address: lg, abi: lgoldAbi, functionName: "mint", args: [amt, account], account, chain: w.chain });
            }
            return w.writeContract({ address: lg, abi: lgoldAbi, functionName: "redeem", args: [amt, account], account, chain: w.chain });
          })
        }
      >
        {t(mode === "mint" ? "mint.btn" : "redeem.btn")}
      </Action>
      <Status s={tx} />
    </div>
  );
}

const SLIPPAGES = [0.3, 0.5, 1];
/** Above this price impact the app won't send the zap at all (env NEXT_PUBLIC_MAX_IMPACT_PCT, default 10). */
const MAX_IMPACT_PCT = Number(process.env.NEXT_PUBLIC_MAX_IMPACT_PCT || 10);

function Buy({ b, feeBps, onDone }: { b: Balances | null; feeBps: number; onDone: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { lang } = usePrefs();
  const [payWith, setPayWith] = useState<"ETH" | "USDT0">("ETH");
  const [v, setV] = useState("");
  const [stake, setStake] = useState(false);
  const [slip, setSlip] = useState(0.5);
  const [quote, setQuote] = useState<{ out: bigint; impact: number } | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [qErr, setQErr] = useState<string | null>(null);
  const tx = useTx(() => (setV(""), onDone()));

  const dec = payWith === "ETH" ? 18 : USDT_DECIMALS;
  const amt = parse(v, dec);
  const pools = useMemo<Address[]>(() => (payWith === "ETH" ? [ADDR.poolEth, ADDR.poolGold] : [ADDR.poolGold]), [payWith]);
  const tokenIn = payWith === "ETH" ? ADDR.weth : ADDR.usdt0;
  const bal = payWith === "ETH" ? b?.eth : b?.usdt;

  useEffect(() => {
    setQuote(null);
    setQErr(null);
    if (amt === 0n || !ADDR.zap) return;
    let alive = true;
    setQuoting(true);
    const id = setTimeout(async () => {
      try {
        const c = browserClient();
        const [{ result }, p] = await Promise.all([
          c.simulateContract({ address: ADDR.zap!, abi: zapAbi, functionName: "quote", args: [tokenIn, amt, pools] }),
          prices(),
        ]);
        // What the input would buy at the pools' spot prices versus the quote. The mint fee is shown
        // separately, so it is added back here: impact = pool fees + slippage through the pools.
        const inUsd = payWith === "ETH" ? Number(formatUnits(amt, 18)) * p.ethUsd : Number(formatUnits(amt, 6));
        const spotOz = inUsd / p.goldUsd;
        const outOz = Number(formatUnits(result, GOLD_DECIMALS)) / (1 - feeBps / 10_000);
        if (alive) setQuote({ out: result, impact: spotOz > 0 ? Math.max(0, (1 - outOz / spotOz) * 100) : 0 });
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
  }, [amt, tokenIn, pools, payWith, feeBps]);

  const minOut = quote ? (quote.out * BigInt(Math.round((100 - slip) * 100))) / 10_000n : 0n;
  const tooMuch = bal !== undefined && amt > bal;
  const high = (quote?.impact ?? 0) > 1;
  const blocked = (quote?.impact ?? 0) > MAX_IMPACT_PCT;

  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">{t("buy.d")}</p>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-mute">{t("buy.pay")}</span>
        <div className="seg !p-1" role="tablist">
          {(["ETH", "USDT0"] as const).map((x) => (
            <button key={x} role="tab" aria-selected={payWith === x} onClick={() => (setPayWith(x), setV(""))} className="!px-4 !py-1.5">
              {x}
            </button>
          ))}
        </div>
      </div>
      <AmountInput value={v} onChange={(x) => (setV(x), tx.reset())} balance={bal} decimals={dec} symbol={payWith} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={stake} onChange={(e) => setStake(e.target.checked)} className="accent-[#e9b949]" />
        {t("buy.stake")}
      </label>
      {(quoting || qErr || quote) && (
      <div className="space-y-2 rounded-2xl border border-white/6 bg-black/20 p-4">
        {quoting && <p className="text-sm text-mute">{t("buy.quote")}</p>}
        {qErr && <p className="text-sm text-bad">{qErr}</p>}
        {quote && (
          <>
            <Line k={t("f.youGet")} v={<Gold oz={Number(formatUnits(quote.out, GOLD_DECIMALS))} digits={6} />} />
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
      )}
      {high && (
        <p className="rounded-xl border border-gold/30 bg-gold/8 p-3 text-sm text-gold-2">
          {t("buy.impactWarn")} {blocked && t("buy.impactBlock", { p: MAX_IMPACT_PCT })}
        </p>
      )}
      <Action
        disabled={tx.busy || !quote || quote.out === 0n || tooMuch || blocked}
        onClick={() =>
          tx.run(async (w, account) => {
            const zap = ADDR.zap!;
            if (payWith === "ETH")
              return w.writeContract({ address: zap, abi: zapAbi, functionName: "zapETH", args: [pools, minOut, stake, account], value: amt, account, chain: w.chain });
            await ensureAllowance(w, account, ADDR.usdt0, zap, amt);
            return w.writeContract({ address: zap, abi: zapAbi, functionName: "zap", args: [ADDR.usdt0, amt, pools, minOut, stake, account], account, chain: w.chain });
          })
        }
      >
        {t("buy.btn")}
      </Action>
      <Status s={tx} />
    </div>
  );
}

function Earn({ b, onDone }: { b: Balances | null; onDone: () => void }) {
  const t = useT();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [v, setV] = useState("");
  const tx = useTx(() => (setV(""), onDone()));
  // Deposits are in LGOLD; withdrawals are in stLGOLD shares (12 decimals: 6 + offset 6).
  const shareDec = GOLD_DECIMALS + 6;
  const amt = parse(v, mode === "in" ? GOLD_DECIMALS : shareDec);
  const bal = mode === "in" ? b?.lgold : b?.st;

  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">{t("earn.d")}</p>
      <div className="seg" role="tablist">
        {(["in", "out"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => (setMode(m), setV(""))}>
            {t(m === "in" ? "earn.deposit" : "earn.withdraw")}
          </button>
        ))}
      </div>
      <AmountInput value={v} onChange={(x) => (setV(x), tx.reset())} balance={bal} decimals={mode === "in" ? GOLD_DECIMALS : shareDec} symbol={mode === "in" ? "LGOLD" : "stLGOLD"} />
      <div className="rounded-2xl border border-white/6 bg-black/20 p-4">
        <Line k={t("earn.yours")} v={<Gold oz={Number(formatUnits(b?.stAssets ?? 0n, GOLD_DECIMALS))} digits={6} />} />
      </div>
      <Action
        disabled={tx.busy || amt === 0n || (bal !== undefined && amt > bal)}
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
        {t(mode === "in" ? "earn.deposit" : "earn.withdraw")}
      </Action>
      <Status s={tx} />
    </div>
  );
}

function Stake({ b, onDone }: { b: Balances | null; onDone: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [v, setV] = useState("");
  const tx = useTx(() => (setV(""), onDone()));
  const amt = parse(v, 18);
  const bal = mode === "in" ? b?.lstr : b?.staked;
  const now = Date.now() / 1000;
  const cd = b?.cooldown;
  const staking = ADDR.staking;

  if (!staking || !ADDR.lstr) return <p className="text-mute">{t("notDeployed")}</p>;
  const sym = (tk: Address) =>
    tk.toLowerCase() === ADDR.lgold?.toLowerCase() ? "LGOLD" : tk.toLowerCase() === ADDR.usdt0.toLowerCase() ? "USDT0" : tk.slice(0, 8);
  const dec = (tk: Address) => (tk.toLowerCase() === ADDR.lgold?.toLowerCase() || tk.toLowerCase() === ADDR.usdt0.toLowerCase() ? 6 : 18);
  const hasRewards = (b?.earned ?? []).some((e) => e.amount > 0n);

  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">{t("stake.d")}</p>
      <div className="space-y-2 rounded-2xl border border-white/6 bg-black/20 p-4">
        <Line k={t("stake.staked")} v={`${fmt(Number(formatUnits(b?.staked ?? 0n, 18)), 2, locale)} LSTR`} />
        <Line k={t("stake.votes")} v={fmt(Number(formatUnits(b?.votes ?? 0n, 18)), 2, locale)} />
        {(b?.earned ?? []).map((e) => (
          <Line key={e.token} k={`${t("stake.earned")} · ${sym(e.token)}`} v={fmt(Number(formatUnits(e.amount, dec(e.token))), 6, locale)} />
        ))}
      </div>
      {cd && cd.amount > 0n && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm">
          <span>
            {cd.readyAt > now
              ? t("stake.cooling", { a: fmt(Number(formatUnits(cd.amount, 18)), 2, locale), t: new Date(cd.readyAt * 1000).toLocaleString(locale) })
              : t("stake.ready", { a: fmt(Number(formatUnits(cd.amount, 18)), 2, locale) })}
          </span>
          <button
            className="btn btn-ghost !py-1.5 text-sm"
            disabled={tx.busy || cd.readyAt > now}
            onClick={() => tx.run((w, account) => w.writeContract({ address: staking, abi: stakingAbi, functionName: "withdraw", account, chain: w.chain }))}
          >
            {t("stake.withdraw")}
          </button>
        </div>
      )}
      <div className="seg" role="tablist">
        {(["in", "out"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => (setMode(m), setV(""))}>
            {t(m === "in" ? "stake.btn" : "stake.cooldown")}
          </button>
        ))}
      </div>
      <AmountInput value={v} onChange={(x) => (setV(x), tx.reset())} balance={bal} decimals={18} symbol="LSTR" />
      <Action
        disabled={tx.busy || amt === 0n || (bal !== undefined && amt > bal)}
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
        {t(mode === "in" ? "stake.btn" : "stake.cooldown")}
      </Action>
      <button
        className="btn btn-ghost w-full"
        disabled={tx.busy || !hasRewards}
        onClick={() => tx.run((w, account) => w.writeContract({ address: staking, abi: stakingAbi, functionName: "claim", account, chain: w.chain }))}
      >
        {t("stake.claim")}
      </button>
      <Status s={tx} />
    </div>
  );
}

