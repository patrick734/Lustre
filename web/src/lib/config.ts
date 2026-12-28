import { getAddress, isAddress, type Address } from "viem";

/** NEXT_PUBLIC_* values are inlined at build time, so each one is read by its literal name. */
function addr(v: string | undefined): Address | null {
  const s = (v ?? "").trim();
  return s && isAddress(s) ? getAddress(s) : null;
}

export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 57073);
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
export const EXPLORER_URL = (process.env.NEXT_PUBLIC_EXPLORER_URL || "https://explorer.inkonchain.com").replace(/\/+$/, "");
export const X_URL = process.env.NEXT_PUBLIC_X_URL || "https://x.com/LustreOnInk";
export const X_URL_ZH = process.env.NEXT_PUBLIC_X_URL_ZH || "";
export const X_URL_KO = process.env.NEXT_PUBLIC_X_URL_KO || "";
export const TELEGRAM_URL = process.env.NEXT_PUBLIC_TELEGRAM_URL || "";
/** $LSTR launches on hookit.fun. Link to the token's page there once it exists. */
export const HOOKIT_URL = (process.env.NEXT_PUBLIC_HOOKIT_URL || "https://hookit.fun").trim();
export const DOCS_URL = (process.env.NEXT_PUBLIC_DOCS_URL || "").trim();
export const AUDIT_URLS = (process.env.NEXT_PUBLIC_AUDIT_URLS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
export const DEPLOY_BLOCK = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || "0");

export const ADDR = {
  lgold: addr(process.env.NEXT_PUBLIC_LGOLD),
  stLgold: addr(process.env.NEXT_PUBLIC_STLGOLD),
  lstr: addr(process.env.NEXT_PUBLIC_LSTR),
  staking: addr(process.env.NEXT_PUBLIC_STAKING),
  feeRouter: addr(process.env.NEXT_PUBLIC_FEE_ROUTER),
  por: addr(process.env.NEXT_PUBLIC_POR),
  zap: addr(process.env.NEXT_PUBLIC_ZAP),
  timelock: addr(process.env.NEXT_PUBLIC_TIMELOCK),
  governor: addr(process.env.NEXT_PUBLIC_GOVERNOR),
  referrals: addr(process.env.NEXT_PUBLIC_REFERRALS),
  airdrop: addr(process.env.NEXT_PUBLIC_AIRDROP),
  mining: addr(process.env.NEXT_PUBLIC_MINING),
  backing: addr(process.env.NEXT_PUBLIC_BACKING) ?? getAddress("0xF50258D3c1dd88946C567920B986A12e65b50dAc"),
  usdt0: addr(process.env.NEXT_PUBLIC_USDT0) ?? getAddress("0x0200C29006150606B650577BBE7B6248F58470c1"),
  weth: addr(process.env.NEXT_PUBLIC_WETH) ?? getAddress("0x4200000000000000000000000000000000000006"),
  poolGold: addr(process.env.NEXT_PUBLIC_POOL_GOLD) ?? getAddress("0x2a487cFadb62E6b6C358DB1dFdF319B38b3c7a8d"),
  poolEth: addr(process.env.NEXT_PUBLIC_POOL_ETH) ?? getAddress("0xaC7fC3e9b9d3377a90650fe62B858fF56bD841C9"),
} as const;

/** The core contracts are set: the site shows live numbers. Otherwise it shows "not deployed yet". */
export const DEPLOYED = Boolean(ADDR.lgold && ADDR.stLgold && ADDR.por);

/** Gold token decimals (XAUt0: 6; 1 token = 1 troy ounce). LGOLD mirrors them. */
export const GOLD_DECIMALS = 6;
export const USDT_DECIMALS = 6;

export const explorerAddress = (a: string) => `${EXPLORER_URL}/address/${a}`;
export const explorerTx = (h: string) => `${EXPLORER_URL}/tx/${h}`;
