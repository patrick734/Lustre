"use client";

import { createContext, createElement, useContext, useEffect, useState } from "react";
import { zeroAddress, type Address } from "viem";
import { ADDR, DEPLOYED, GOLD_DECIMALS, USDT_DECIMALS } from "./config";
import { erc20Abi, feeRouterAbi, lgoldAbi, poolAbi, porAbi, stakingAbi, timelockAbi, vaultAbi } from "./abi";
import { browserClient } from "./chain";
import { priceFromSqrt, toNum } from "./format";

export type Live = {
  block: bigint;
  readAt: number; // ms
  held: number; // oz
  supply: number; // oz
  ratioBps: number;
  mintFeeBps: number;
  redeemFeeBps: number;
  mintPaused: boolean;
  redeemPaused: boolean;
  redeemPausedUntil: number;
  owner: Address;
  inVault: number; // LGOLD held by stLGOLD (oz)
  vaultAssets: number; // stLGOLD totalAssets (oz, unlocked)
  inStaking: number; // LGOLD waiting in staking rewards (oz)
  stakedLstr: number;
  backingOnInk: number; // all XAUt0 on Ink (oz)
  goldUsd: number; // USDT0 per oz from the Ink pool
  ethUsd: number;
  split: { staking: number; vault: number; treasury: number; insurance: number };
  snapshot: { time: number; held: number; supply: number; ratioBps: number } | null;
  snapshotCount: number;
  attestation: { date: number; hash: string; url: string; auditor: string } | null;
  timelockDelay: number | null;
  lstrSupply: number | null; // set once $LSTR exists (hookit.fun)
  stShares: number; // stLGOLD supply in shares
  stRate: number; // LGOLD per stLGOLD
  rewardEnds: number | null; // end of the current 7-day reward stream for LSTR stakers (LGOLD)
};

const c = browserClient();

/** Spot prices from the pools: gold in USDT0 per oz, ETH in USDT0. */
export async function prices(): Promise<{ goldUsd: number; ethUsd: number }> {
  const [g0, gs, e0, es] = await Promise.all([
    c.readContract({ address: ADDR.poolGold, abi: poolAbi, functionName: "token0" }),
    c.readContract({ address: ADDR.poolGold, abi: poolAbi, functionName: "slot0" }),
    c.readContract({ address: ADDR.poolEth, abi: poolAbi, functionName: "token0" }),
    c.readContract({ address: ADDR.poolEth, abi: poolAbi, functionName: "slot0" }),
  ]);
  // gold pool: USDT0 (6) / XAUt0 (6)
  const pg = priceFromSqrt(gs[0], 6, 6); // token1 per token0
  const goldUsd = g0.toLowerCase() === ADDR.usdt0.toLowerCase() ? 1 / pg : pg;
  // eth pool: USDT0 (6) / WETH (18)
  const ethIs0 = e0.toLowerCase() === ADDR.weth.toLowerCase();
  const pe = ethIs0 ? priceFromSqrt(es[0], 18, 6) : priceFromSqrt(es[0], 6, 18);
  const ethUsd = ethIs0 ? pe : 1 / pe;
  return { goldUsd, ethUsd };
}

export async function readLive(): Promise<Live | null> {
  if (!DEPLOYED) return null;
  const lg = ADDR.lgold!;
  const st = ADDR.stLgold!;
  const por = ADDR.por!;
  const staking = ADDR.staking ?? zeroAddress;
  const router = ADDR.feeRouter;

  const [block, reserves, mintFee, redeemFee, mintPaused, redeemPaused, pausedUntil, owner, inVault, vaultAssets, inStaking, staked, backingSupply, latest, count, attest] =
    await Promise.all([
      c.getBlockNumber(),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "reserves" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "mintFeeBps" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "redeemFeeBps" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "mintPaused" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "redeemPaused" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "redeemPausedUntil" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "owner" }),
      c.readContract({ address: lg, abi: lgoldAbi, functionName: "balanceOf", args: [st] }),
      c.readContract({ address: st, abi: vaultAbi, functionName: "totalAssets" }),
      ADDR.staking ? c.readContract({ address: lg, abi: lgoldAbi, functionName: "balanceOf", args: [staking] }) : Promise.resolve(0n),
      ADDR.staking ? c.readContract({ address: staking, abi: stakingAbi, functionName: "totalSupply" }) : Promise.resolve(0n),
      c.readContract({ address: ADDR.backing, abi: erc20Abi, functionName: "totalSupply" }),
      c.readContract({ address: por, abi: porAbi, functionName: "latest" }),
      c.readContract({ address: por, abi: porAbi, functionName: "snapshotCount" }),
      c.readContract({ address: por, abi: porAbi, functionName: "attestationInfo" }),
    ]);

  const split = router
    ? await Promise.all(
        (["stakingBps", "vaultBps", "treasuryBps", "insuranceBps"] as const).map((f) =>
          c.readContract({ address: router, abi: feeRouterAbi, functionName: f }),
        ),
      )
    : [5000, 0, 3000, 2000];
  const delay = ADDR.timelock
    ? Number(await c.readContract({ address: ADDR.timelock, abi: timelockAbi, functionName: "getMinDelay" }).catch(() => 0n))
    : null;
  const p = await prices().catch(() => ({ goldUsd: NaN, ethUsd: NaN }));
  const [lstrSupply, stShares, oneShare, reward] = await Promise.all([
    ADDR.lstr ? c.readContract({ address: ADDR.lstr, abi: erc20Abi, functionName: "totalSupply" }).catch(() => null) : Promise.resolve(null),
    c.readContract({ address: st, abi: vaultAbi, functionName: "totalSupply" }),
    c.readContract({ address: st, abi: vaultAbi, functionName: "convertToAssets", args: [10n ** 12n] }),
    ADDR.staking ? c.readContract({ address: staking, abi: stakingAbi, functionName: "rewards", args: [lg] }).catch(() => null) : Promise.resolve(null),
  ]);

  return {
    block,
    readAt: Date.now(),
    held: toNum(reserves[0], GOLD_DECIMALS),
    supply: toNum(reserves[1], GOLD_DECIMALS),
    ratioBps: Number(reserves[2]),
    mintFeeBps: Number(mintFee),
    redeemFeeBps: Number(redeemFee),
    mintPaused,
    redeemPaused,
    redeemPausedUntil: Number(pausedUntil),
    owner,
    inVault: toNum(inVault, GOLD_DECIMALS),
    vaultAssets: toNum(vaultAssets, GOLD_DECIMALS),
    inStaking: toNum(inStaking, GOLD_DECIMALS),
    stakedLstr: toNum(staked, 18),
    backingOnInk: toNum(backingSupply, GOLD_DECIMALS),
    goldUsd: p.goldUsd,
    ethUsd: p.ethUsd,
    split: { staking: Number(split[0]), vault: Number(split[1]), treasury: Number(split[2]), insurance: Number(split[3]) },
    snapshot: latest[0] ? { time: Number(latest[0]), held: toNum(latest[1], GOLD_DECIMALS), supply: toNum(latest[2], GOLD_DECIMALS), ratioBps: Number(latest[3]) } : null,
    snapshotCount: Number(count),
    attestation: attest[0] ? { date: Number(attest[0]), hash: attest[1], url: attest[2], auditor: attest[3] } : null,
    timelockDelay: delay,
    lstrSupply: lstrSupply === null ? null : toNum(lstrSupply, 18),
    stShares: toNum(stShares, 12),
    stRate: toNum(oneShare, GOLD_DECIMALS),
    rewardEnds: reward && reward[1] > 0n ? Number(reward[1]) : null,
  };
}

type LiveState = { live: Live | null; error: string | null };
const LiveCtx = createContext<LiveState>({ live: null, error: null });

/** One shared poll of the protocol numbers for the whole site. */
export function LiveProvider({ children, everyMs = 12_000 }: { children: React.ReactNode; everyMs?: number }) {
  const [state, setState] = useState<LiveState>({ live: null, error: null });
  useEffect(() => {
    let alive = true;
    const run = () =>
      readLive()
        .then((l) => alive && setState({ live: l, error: null }))
        .catch((e) => alive && setState((p) => ({ live: p.live, error: String(e?.shortMessage ?? e?.message ?? e) })));
    run();
    const id = setInterval(run, everyMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [everyMs]);
  return createElement(LiveCtx.Provider, { value: state }, children);
}

/** Live protocol numbers, shared by every component. */
export function useLive() {
  return useContext(LiveCtx);
}

export { USDT_DECIMALS };
