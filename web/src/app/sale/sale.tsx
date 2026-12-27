"use client";

import { useCallback, useEffect, useState } from "react";
import { formatUnits, parseUnits, type Address } from "viem";
import { ConnectButton } from "@/components/chrome";
import { erc20Abi, saleAbi } from "@/lib/abi";
import { browserClient } from "@/lib/chain";
import { ADDR, explorerTx } from "@/lib/config";
import { fmt } from "@/lib/format";
import { useLocale, useT } from "@/lib/prefs";
import { ensureAllowance, useTx } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

type S = {
  payToken: Address;
  payDec: number;
  price: bigint;
  tokensForSale: bigint;
  softCap: bigint;
  hardCap: bigint;
  walletCap: bigint;
  start: number;
  end: number;
  raised: bigint;
  succeeded: boolean;
  paid: bigint;
  done: boolean;
  bal: bigint;
};

export function Sale() {
  const t = useT();
  const locale = useLocale();
  const { address } = useWallet();
  const [s, setS] = useState<S | null>(null);
  const [v, setV] = useState("");
  const [agree, setAgree] = useState(false);
  const [now, setNow] = useState(() => Date.now() / 1000);

  const load = useCallback(async () => {
    const sale = ADDR.sale;
    if (!sale) return;
    const c = browserClient();
    const r = (f: "payToken" | "price" | "tokensForSale" | "softCap" | "hardCap" | "walletCap" | "start" | "end" | "raised" | "succeeded") =>
      c.readContract({ address: sale, abi: saleAbi, functionName: f });
    const [payToken, price, tokensForSale, softCap, hardCap, walletCap, start, end, raised, succeeded] = await Promise.all([
      r("payToken"),
      r("price"),
      r("tokensForSale"),
      r("softCap"),
      r("hardCap"),
      r("walletCap"),
      r("start"),
      r("end"),
      r("raised"),
      r("succeeded"),
    ]);
    const pt = payToken as Address;
    const [payDec, paid, done, bal] = await Promise.all([
      c.readContract({ address: pt, abi: erc20Abi, functionName: "decimals" }),
      address ? c.readContract({ address: sale, abi: saleAbi, functionName: "paid", args: [address] }) : Promise.resolve(0n),
      address ? c.readContract({ address: sale, abi: saleAbi, functionName: "done", args: [address] }) : Promise.resolve(false),
      address ? c.readContract({ address: pt, abi: erc20Abi, functionName: "balanceOf", args: [address] }) : Promise.resolve(0n),
    ]);
    setS({
      payToken: pt,
      payDec: Number(payDec),
      price: price as bigint,
      tokensForSale: tokensForSale as bigint,
      softCap: softCap as bigint,
      hardCap: hardCap as bigint,
      walletCap: walletCap as bigint,
      start: Number(start),
      end: Number(end),
      raised: raised as bigint,
      succeeded: succeeded as boolean,
      paid,
      done,
      bal,
    });
  }, [address]);

  useEffect(() => {
    load().catch(() => {});
    const id = setInterval(() => {
      setNow(Date.now() / 1000);
      load().catch(() => {});
    }, 15_000);
    return () => clearInterval(id);
  }, [load]);

  const tx = useTx(() => (setV(""), load()));

  if (!ADDR.sale)
    return (
      <Wrap>
        <p className="card p-6 text-mute">{t("sale.none")}</p>
      </Wrap>
    );
  if (!s)
    return (
      <Wrap>
        <div className="card h-64 animate-pulse" />
      </Wrap>
    );

  const n = (x: bigint) => Number(formatUnits(x, s.payDec));
  let amt = 0n;
  try {
    amt = v.trim() ? parseUnits(v.trim().replace(/,/g, "") as `${number}`, s.payDec) : 0n;
  } catch {}
  const open = now >= s.start && now < s.end;
  const ended = now >= s.end;
  const room = s.walletCap - s.paid;
  const lstrOut = s.price > 0n ? (amt * 10n ** 18n) / s.price : 0n;
  const progress = s.hardCap > 0n ? Number((s.raised * 10_000n) / s.hardCap) / 100 : 0;
  // price is payToken units per 1e18 LSTR
  const priceNum = n(s.price);

  return (
    <Wrap>
      <div className="card space-y-5 p-6">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <Info k={t("sale.price")} v={`${fmt(priceNum, 4, locale)} USDT0 / LSTR`} />
          <Info k={t("sale.raised")} v={`${fmt(n(s.raised), 0, locale)} / ${fmt(n(s.hardCap), 0, locale)} USDT0`} />
          <Info k="Soft cap" v={`${fmt(n(s.softCap), 0, locale)} USDT0`} />
          <Info k={t("sale.cap")} v={`${fmt(n(s.paid), 2, locale)} / ${fmt(n(s.walletCap), 0, locale)} USDT0`} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ink-3">
          <div className="h-full bg-gold" style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
        <p className="text-sm text-mute">
          {now < s.start
            ? t("sale.opens", { t: new Date(s.start * 1000).toLocaleString(locale) })
            : open
              ? t("sale.closes", { t: new Date(s.end * 1000).toLocaleString(locale) })
              : t("sale.ended")}
        </p>

        {open && (
          <div className="space-y-3">
            <input
              className="input num"
              inputMode="decimal"
              placeholder="0.0 USDT0"
              value={v}
              onChange={(e) => setV(e.target.value.replace(/[^0-9.,]/g, ""))}
              aria-label="USDT0"
            />
            <p className="num text-sm text-mute">
              ≈ {fmt(Number(formatUnits(lstrOut, 18)), 2, locale)} LSTR · {t("f.balance")}: {fmt(n(s.bal), 2, locale)} USDT0
            </p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 accent-[#e9b949]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>{t("sale.attest")}</span>
            </label>
            {address ? (
              <button
                className="btn btn-gold w-full"
                disabled={tx.busy || !agree || amt === 0n || amt > room || amt > s.bal}
                onClick={() =>
                  tx.run(async (w, account) => {
                    await ensureAllowance(w, account, s.payToken, ADDR.sale!, amt);
                    return w.writeContract({ address: ADDR.sale!, abi: saleAbi, functionName: "buy", args: [amt], account, chain: w.chain });
                  })
                }
              >
                {t("sale.buy")}
              </button>
            ) : (
              <div className="flex justify-center">
                <ConnectButton />
              </div>
            )}
          </div>
        )}

        {ended && address && s.paid > 0n && !s.done && (
          <button
            className="btn btn-gold w-full"
            disabled={tx.busy}
            onClick={() =>
              tx.run((w, account) =>
                w.writeContract({ address: ADDR.sale!, abi: saleAbi, functionName: s.succeeded ? "claim" : "refund", account, chain: w.chain }),
              )
            }
          >
            {s.succeeded ? t("sale.claim") : t("sale.refund")}
          </button>
        )}

        {tx.msg && (
          <p className={`text-sm ${tx.ok === false ? "text-bad" : tx.ok ? "text-good" : "text-mute"}`}>
            {tx.msg}{" "}
            {tx.hash && (
              <a className="text-gold underline" href={explorerTx(tx.hash)} target="_blank" rel="noreferrer">
                {t("tx.view")}
              </a>
            )}
          </p>
        )}
      </div>
    </Wrap>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl space-y-4 py-10">
      <h1 className="text-3xl font-bold">{t("sale.title")}</h1>
      <p className="text-mute">{t("sale.d")}</p>
      {children}
      <p className="text-xs text-mute">{t("r.token")}</p>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-xs text-mute">{k}</div>
      <div className="num font-medium">{v}</div>
    </div>
  );
}
