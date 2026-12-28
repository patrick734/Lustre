"use client";

import { Reveal, Skeleton } from "@/components/motion";
import { useCallback, useEffect, useState } from "react";
import { formatUnits, type Address, type Hex } from "viem";
import { ConnectButton } from "@/components/chrome";
import { airdropAbi, miningAbi } from "@/lib/abi";
import { browserClient } from "@/lib/chain";
import { ADDR, explorerTx } from "@/lib/config";
import { fmt } from "@/lib/format";
import { useLocale, useT } from "@/lib/prefs";
import { useTx, type TxState } from "@/lib/tx";
import { useWallet } from "@/lib/wallet";

type Claims = {
  airdrop: { root: Hex; contract: Address; preview: boolean; entry: { amount: string; points: number; proof: Hex[] } | null } | null;
  mining: { root: Hex; contract: Address; token: Address; epochs: number; entry: { cumulative: string; proof: Hex[] } | null } | null;
};

const lstr = (v: bigint) => Number(formatUnits(v, 18));

export function Claim() {
  const t = useT();
  const { address } = useWallet();
  const [c, setC] = useState<Claims | null | undefined>(undefined);

  const load = useCallback(() => {
    if (!address) return;
    fetch(`/api/claims?address=${address}`)
      .then((r) => r.json())
      .then(setC)
      .catch(() => setC(null));
  }, [address]);
  useEffect(load, [load]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Reveal>
        <h1 className="font-display text-5xl">{t("claim.title")}</h1>
        <p className="mt-2 text-mute">{t("claim.sub")}</p>
      </Reveal>
      {!address ? (
        <div className="card flex justify-center p-8">
          <ConnectButton />
        </div>
      ) : (
        <>
          <Airdrop c={c} />
          <Mining c={c} />
        </>
      )}
    </div>
  );
}

function Shell({ title, rule, children }: { title: string; rule: string; children: React.ReactNode }) {
  return (
    <Reveal as="section" className="card space-y-4 p-6">
      <div>
        <h2 className="font-display text-2xl">{title}</h2>
        <p className="text-sm text-mute">{rule}</p>
      </div>
      {children}
    </Reveal>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-mute">{k}</span>
      <span className={`num ${strong ? "text-lg font-semibold text-gold" : ""}`}>{v}</span>
    </div>
  );
}

function Status({ s }: { s: TxState }) {
  const t = useT();
  if (!s.msg) return null;
  return (
    <p className={`text-sm ${s.ok === false ? "text-bad" : s.ok ? "text-good" : "text-mute"}`}>
      {s.msg}{" "}
      {s.hash && (
        <a className="text-gold underline" href={explorerTx(s.hash)} target="_blank" rel="noreferrer">
          {t("tx.view")}
        </a>
      )}
    </p>
  );
}

function Airdrop({ c }: { c: Claims | null | undefined }) {
  const t = useT();
  const locale = useLocale();
  const { address } = useWallet();
  const [s, setS] = useState<{ root: Hex; start: number; vested: bigint; claimed: bigint } | null>(null);
  const a = c?.airdrop;
  const contract = ADDR.airdrop ?? a?.contract ?? null;

  const read = useCallback(async () => {
    if (!contract || !address) return;
    const cl = browserClient();
    const total = BigInt(a?.entry?.amount ?? "0");
    const [root, start, vested, claimed] = await Promise.all([
      cl.readContract({ address: contract, abi: airdropAbi, functionName: "root" }),
      cl.readContract({ address: contract, abi: airdropAbi, functionName: "start" }),
      cl.readContract({ address: contract, abi: airdropAbi, functionName: "vested", args: [total] }),
      cl.readContract({ address: contract, abi: airdropAbi, functionName: "claimed", args: [address] }),
    ]);
    setS({ root, start: Number(start), vested, claimed });
  }, [contract, address, a?.entry?.amount]);
  useEffect(() => {
    read().catch(() => {});
  }, [read]);
  const tx = useTx(() => read());

  let body: React.ReactNode;
  if (c === undefined) body = <Skeleton className="h-24 w-full" />;
  else if (a && !contract) body = <p className="text-sm text-mute">{t("claim.afterLaunch")}</p>;
  else if (a && !s) body = <Skeleton className="h-24 w-full" />;
  else if (!a) body = <p className="text-sm text-mute">{t("claim.notPublished")}</p>;
  else if (!a.entry) body = <p className="text-sm text-mute">{t("claim.notEligible")}</p>;
  else if (s) {
    const total = BigInt(a.entry.amount);
    const claimable = s.vested > s.claimed ? s.vested - s.claimed : 0n;
    const rootOk = s.root.toLowerCase() === a.root.toLowerCase();
    const open = Date.now() / 1000 >= s.start;
    body = (
      <>
        {a.preview && <p className="text-sm text-gold">{t("claim.preview")}</p>}
        <div className="space-y-1">
          <Row k={t("claim.allocation")} v={`${fmt(lstr(total), 2, locale)} LSTR`} />
          <Row k={t("pts.title")} v={fmt(a.entry.points, 0, locale)} />
          <Row k={t("claim.unlocked")} v={`${fmt(lstr(s.vested), 2, locale)} LSTR`} />
          <Row k={t("claim.claimed")} v={`${fmt(lstr(s.claimed), 2, locale)} LSTR`} />
          <Row k={t("claim.claimable")} v={`${fmt(lstr(claimable), 2, locale)} LSTR`} strong />
        </div>
        {!rootOk && <p className="text-sm text-bad">{t("claim.rootMismatch")}</p>}
        {rootOk && !open && <p className="text-sm text-mute">{t("claim.startsAt", { t: new Date(s.start * 1000).toLocaleString(locale) })}</p>}
        <button
          className="btn btn-gold w-full"
          disabled={tx.busy || !rootOk || !open || claimable === 0n}
          onClick={() =>
            tx.run((w, account) =>
              w.writeContract({ address: contract!, abi: airdropAbi, functionName: "claim", args: [account, total, a.entry!.proof], account, chain: w.chain }),
            )
          }
        >
          {t("claim.claimBtn", { a: fmt(lstr(claimable), 2, locale) })}
        </button>
        <Status s={tx} />
      </>
    );
  }
  return (
    <Shell title={t("claim.airdrop")} rule={t("claim.airdropRule")}>
      {body}
    </Shell>
  );
}

function Mining({ c }: { c: Claims | null | undefined }) {
  const t = useT();
  const locale = useLocale();
  const { address } = useWallet();
  const m = c?.mining;
  const contract = ADDR.mining ?? m?.contract ?? null;
  const [s, setS] = useState<{ root: Hex; pending: Hex; pendingAt: number; claimed: bigint } | null>(null);

  const read = useCallback(async () => {
    if (!contract || !address || !m) return;
    const cl = browserClient();
    const [root, pending, pendingAt, claimed] = await Promise.all([
      cl.readContract({ address: contract, abi: miningAbi, functionName: "root" }),
      cl.readContract({ address: contract, abi: miningAbi, functionName: "pendingRoot" }),
      cl.readContract({ address: contract, abi: miningAbi, functionName: "pendingAt" }),
      cl.readContract({ address: contract, abi: miningAbi, functionName: "claimed", args: [address, m.token] }),
    ]);
    setS({ root, pending, pendingAt: Number(pendingAt), claimed });
  }, [contract, address, m]);
  useEffect(() => {
    read().catch(() => {});
  }, [read]);
  const tx = useTx(() => read());

  let body: React.ReactNode;
  if (c === undefined || (m && !s)) body = <div className="h-24 " />;
  else if (!m) body = <p className="text-sm text-mute">{t("claim.notPublished")}</p>;
  else if (!m.entry) body = <p className="text-sm text-mute">{t("claim.notEligible")}</p>;
  else if (s) {
    const cumulative = BigInt(m.entry.cumulative);
    const rootOk = s.root.toLowerCase() === m.root.toLowerCase();
    const isPending = !rootOk && s.pending.toLowerCase() === m.root.toLowerCase();
    const claimable = rootOk && cumulative > s.claimed ? cumulative - s.claimed : 0n;
    body = (
      <>
        <div className="space-y-1">
          <Row k={t("claim.earned")} v={`${fmt(lstr(cumulative), 2, locale)} LSTR`} />
          <Row k={t("claim.claimed")} v={`${fmt(lstr(s.claimed), 2, locale)} LSTR`} />
          <Row k={t("claim.claimable")} v={`${fmt(lstr(claimable), 2, locale)} LSTR`} strong />
        </div>
        {isPending && <p className="text-sm text-mute">{t("claim.pendingRoot", { t: new Date(s.pendingAt * 1000).toLocaleString(locale) })}</p>}
        {!rootOk && !isPending && <p className="text-sm text-bad">{t("claim.rootMismatch")}</p>}
        <button
          className="btn btn-gold w-full"
          disabled={tx.busy || claimable === 0n}
          onClick={() =>
            tx.run((w, account) =>
              w.writeContract({ address: contract!, abi: miningAbi, functionName: "claim", args: [account, m.token, cumulative, m.entry!.proof], account, chain: w.chain }),
            )
          }
        >
          {t("claim.claimBtn", { a: fmt(lstr(claimable), 2, locale) })}
        </button>
        <Status s={tx} />
      </>
    );
  }
  return (
    <Shell title={t("claim.mining")} rule={t("claim.miningRule")}>
      {body}
    </Shell>
  );
}
