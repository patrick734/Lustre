// Hourly upkeep anyone may do; the keeper wallet has no special rights, it only pays gas (cents on Ink).
//   ProofOfReserves.snapshot()   stores the reserve ratio on-chain (at most once an hour)
//   FeeRouter.distribute(token)  pays out collected fees (LGOLD, USDT0) to stLGOLD, stakers, treasury, insurance
// Needs KEEPER_PRIVATE_KEY (a fresh wallet holding a little ETH on Ink). Skips quietly without it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { defineChain } from "viem";

const key = process.env.KEEPER_PRIVATE_KEY?.trim();
if (!key) {
  console.log("KEEPER_PRIVATE_KEY not set; skipping snapshot and fee distribution");
  process.exit(0);
}
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfg = JSON.parse(readFileSync(process.env.CONFIG || path.join(ROOT, "config.json"), "utf8"));
const dep = JSON.parse(readFileSync(path.resolve(ROOT, cfg.deployment), "utf8"));
const rpc = process.env.RPC_URL || cfg.rpcUrl;
const ink = defineChain({ id: 57073, name: "Ink", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const pub = createPublicClient({ chain: ink, transport: http(rpc) });
const account = privateKeyToAccount(key.startsWith("0x") ? key : `0x${key}`);
const wallet = createWalletClient({ chain: ink, transport: http(rpc), account });

const porAbi = parseAbi(["function snapshot()", "error TooSoon()"]);
const routerAbi = parseAbi(["function distribute(address token)"]);
const erc20 = parseAbi(["function balanceOf(address) view returns (uint256)"]);
const USDT0 = "0x0200C29006150606B650577BBE7B6248F58470c1";

async function send(label, req) {
  try {
    const { request } = await pub.simulateContract({ ...req, account });
    const hash = await wallet.writeContract(request);
    const r = await pub.waitForTransactionReceipt({ hash });
    console.log(`${label}: ${r.status} ${hash}`);
  } catch (e) {
    const name = e.walk?.((x) => x?.data?.errorName)?.data?.errorName; // e.g. TooSoon: snapshot taken less than an hour ago
    console.log(`${label}: skipped (${name ?? e.shortMessage ?? e.message})`);
  }
}

const eth = await pub.getBalance({ address: account.address });
console.log(`keeper ${account.address}, ${Number(eth) / 1e18} ETH`);
if (eth === 0n) process.exit(0);

await send("snapshot", { address: dep.ProofOfReserves, abi: porAbi, functionName: "snapshot" });
for (const token of [dep.LustreGold, USDT0]) {
  const bal = await pub.readContract({ address: token, abi: erc20, functionName: "balanceOf", args: [dep.FeeRouter] });
  if (bal > 0n) await send(`distribute ${token}`, { address: dep.FeeRouter, abi: routerAbi, functionName: "distribute", args: [token] });
}
