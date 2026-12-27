"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createWalletClient, custom, getAddress, type Address, type EIP1193Provider, type WalletClient } from "viem";
import { CHAIN_ID, EXPLORER_URL } from "./config";
import { inkChain } from "./chain";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

type Ctx = {
  address: Address | null;
  chainId: number | null;
  hasWallet: boolean;
  connect: () => Promise<void>;
  switchToInk: () => Promise<void>;
  wallet: () => WalletClient | null;
};

const WalletCtx = createContext<Ctx>({
  address: null,
  chainId: null,
  hasWallet: false,
  connect: async () => {},
  switchToInk: async () => {},
  wallet: () => null,
});

const PUBLIC_INK_RPC = "https://rpc-gel.inkonchain.com";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [hasWallet, setHasWallet] = useState(false);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    setHasWallet(true);
    // Reconnect silently if the site was already allowed.
    eth.request({ method: "eth_accounts" }).then((a) => setAddress(a[0] ? getAddress(a[0]) : null)).catch(() => {});
    eth.request({ method: "eth_chainId" }).then((c) => setChainId(Number(c))).catch(() => {});
    const onAccounts = (a: string[]) => setAddress(a[0] ? getAddress(a[0]) : null);
    const onChain = (c: string) => setChainId(Number(c));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, []);

  const switchToInk = useCallback(async () => {
    const eth = window.ethereum;
    if (!eth) return;
    const hex = `0x${CHAIN_ID.toString(16)}` as const;
    try {
      await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e) {
      if ((e as { code?: number }).code !== 4902) throw e;
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hex,
            chainName: "Ink",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: [PUBLIC_INK_RPC],
            blockExplorerUrls: [EXPLORER_URL],
          },
        ],
      });
    }
  }, []);

  const connect = useCallback(async () => {
    const eth = window.ethereum;
    if (!eth) return;
    const a = await eth.request({ method: "eth_requestAccounts" });
    setAddress(a[0] ? getAddress(a[0]) : null);
    const c = Number(await eth.request({ method: "eth_chainId" }));
    setChainId(c);
    if (c !== CHAIN_ID) await switchToInk();
  }, [switchToInk]);

  const wallet = useCallback(() => {
    const eth = window.ethereum;
    if (!eth || !address) return null;
    return createWalletClient({ account: address, chain: inkChain(PUBLIC_INK_RPC), transport: custom(eth) });
  }, [address]);

  const value = useMemo(
    () => ({ address, chainId, hasWallet, connect, switchToInk, wallet }),
    [address, chainId, hasWallet, connect, switchToInk, wallet],
  );
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}

export const useWallet = () => useContext(WalletCtx);
