"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useState } from "react";
import { parseUnits, type Address } from "viem";
import { erc20Abi, stakingAbi, vaultAbi } from "./abi";
import { browserClient } from "./chain";
import { ADDR, DEPLOYED } from "./config";
import { useWallet } from "./wallet";

export type Balances = {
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

function useBalancesFor(address: Address | null) {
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

export function parse(v: string, d: number): bigint {
  try {
    const s = v.trim().replace(/,/g, "");
    return s ? parseUnits(s as `${number}`, d) : 0n;
  } catch {
    return 0n;
  }
}

type Ctx = { b: Balances | null; reload: () => Promise<void> };
const BalCtx = createContext<Ctx>({ b: null, reload: async () => {} });

/** The connected wallet's balances, shared by every page of the app. */
export function BalancesProvider({ children }: { children: React.ReactNode }) {
  const { address } = useWallet();
  const v = useBalancesFor(address);
  return createElement(BalCtx.Provider, { value: v }, children);
}
export const useBalances = () => useContext(BalCtx);
