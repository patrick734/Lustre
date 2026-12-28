// Copies the deployed contract addresses into src/lib/deployment.json, which the site reads at
// build time. Commit the result and Vercel picks it up on the next deploy.
// Usage: node scripts/sync-deployment.mjs [../contracts/deployments/57073.json]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const contracts = path.resolve(here, "../../contracts");
const file = path.resolve(process.argv[2] || path.join(contracts, "deployments/57073.json"));
const d = JSON.parse(readFileSync(file, "utf8"));

// the first block of the gold-side deploy, so the reserves history starts there
const broadcast = path.join(contracts, "broadcast/Deploy.s.sol/57073/run-latest.json");
let deployBlock = d.deployBlock;
if (!deployBlock && existsSync(broadcast)) {
  const receipts = JSON.parse(readFileSync(broadcast, "utf8")).receipts ?? [];
  const blocks = receipts.map((r) => parseInt(r.blockNumber, 16)).filter(Number.isFinite);
  if (blocks.length) deployBlock = Math.min(...blocks);
}

const keys = ["LustreGold", "StakedLustreGold", "FeeRouter", "ProofOfReserves", "LustreZap", "LustreReferrals", "MerkleRewards",
  "LustreToken", "LustreStaking", "Timelock", "Governor", "PointsAirdrop"];
const out = {};
for (const k of keys) if (d[k]) out[k] = d[k];
if (deployBlock) out.deployBlock = Number(deployBlock);
const target = path.join(here, "../src/lib/deployment.json");
writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${path.relative(process.cwd(), target)}`);
for (const k of keys) console.log(`${(k + ":").padEnd(18)} ${out[k] ?? "not yet"}`);
console.log(`${"deployBlock:".padEnd(18)} ${out.deployBlock ?? "unknown: the reserves history will start from recent blocks"}`);
