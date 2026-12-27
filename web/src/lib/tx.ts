"use client";

import { useCallback, useState } from "react";
import { type Address, type Hash, type WalletClient } from "viem";
import { erc20Abi } from "./abi";
import { browserClient } from "./chain";
import { CHAIN_ID } from "./config";
import { useT } from "./prefs";
import { useWallet } from "./wallet";

export type TxState = { busy: boolean; msg: string | null; hash: Hash | null; ok: boolean | null };

/** Runs wallet transactions one after another and reports progress in the visitor's language. */
export function useTx(onDone?: () => void) {
  const t = useT();
  const { address, chainId, wallet, switchToInk } = useWallet();
  const [s, setS] = useState<TxState>({ busy: false, msg: null, hash: null, ok: null });

  const run = useCallback(
    async (steps: (w: WalletClient, account: Address) => Promise<Hash | null>[] | Promise<Hash | null>) => {
      const w = wallet();
      if (!w || !address) return;
      const c = browserClient();
      try {
        if (chainId !== CHAIN_ID) await switchToInk();
        setS({ busy: true, msg: t("tx.wait"), hash: null, ok: null });
        const list = await steps(w, address);
        const hashes = Array.isArray(list) ? list : [list];
        let last: Hash | null = null;
        for (const h of hashes) {
          const hash = await h;
          if (!hash) continue;
          last = hash;
          setS({ busy: true, msg: t("tx.pending"), hash, ok: null });
          const r = await c.waitForTransactionReceipt({ hash });
          if (r.status !== "success") throw new Error("reverted");
        }
        setS({ busy: false, msg: t("tx.done"), hash: last, ok: true });
        onDone?.();
      } catch (e) {
        const err = e as { shortMessage?: string; message?: string };
        setS((p) => ({ busy: false, msg: t("tx.failed", { e: (err.shortMessage ?? err.message ?? String(e)).split("\n")[0] }), hash: p.hash, ok: false }));
      }
    },
    [wallet, address, chainId, switchToInk, t, onDone],
  );

  const reset = useCallback(() => setS((p) => (p.busy || !p.msg ? p : { busy: false, msg: null, hash: null, ok: null })), []);

  return { ...s, run, reset };
}

/** Approves exactly `amount` for `spender` if needed (no unlimited approvals), then waits for it. Returns null when no approval was needed. */
export async function ensureAllowance(w: WalletClient, account: Address, token: Address, spender: Address, amount: bigint): Promise<Hash | null> {
  const c = browserClient();
  const allowance = await c.readContract({ address: token, abi: erc20Abi, functionName: "allowance", args: [account, spender] });
  if (allowance >= amount) return null;
  const hash = await w.writeContract({ address: token, abi: erc20Abi, functionName: "approve", args: [spender, amount], account, chain: w.chain });
  await c.waitForTransactionReceipt({ hash });
  return hash;
}
