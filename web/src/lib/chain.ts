import { createPublicClient, defineChain, http } from "viem";
import { CHAIN_ID, EXPLORER_URL } from "./config";

export function inkChain(rpcUrl: string) {
  return defineChain({
    id: CHAIN_ID,
    name: "Ink",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
    blockExplorers: { default: { name: "Ink Explorer", url: EXPLORER_URL } },
    contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
  });
}

/** Browser reads go through this site's /api/rpc, so the RPC endpoint (and any key in it) stays on the server. */
export function browserClient() {
  const url = typeof window === "undefined" ? "http://localhost/api/rpc" : `${window.location.origin}/api/rpc`;
  const chain = inkChain(url);
  return createPublicClient({ chain, transport: http(url, { batch: { wait: 16 } }), batch: { multicall: true } });
}

/** Server-side client straight to RPC_URL. */
export function serverClient() {
  const url = process.env.RPC_URL || "https://rpc-gel.inkonchain.com";
  return createPublicClient({ chain: inkChain(url), transport: http(url), batch: { multicall: true } });
}
