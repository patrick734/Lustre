// Prints NEXT_PUBLIC_* lines for the web app from a contracts deployment file.
// Usage: node scripts/env-from-deployment.mjs ../contracts/deployments/57073.json [deployBlock] >> .env.local
import { readFileSync } from "node:fs";

const [file, block] = process.argv.slice(2);
if (!file) {
  console.error("usage: node scripts/env-from-deployment.mjs <deployments/<name>.json> [deployBlock]");
  process.exit(1);
}
const d = JSON.parse(readFileSync(file, "utf8"));
const map = {
  NEXT_PUBLIC_LGOLD: "LustreGold",
  NEXT_PUBLIC_STLGOLD: "StakedLustreGold",
  NEXT_PUBLIC_LSTR: "LustreToken",
  NEXT_PUBLIC_STAKING: "LustreStaking",
  NEXT_PUBLIC_FEE_ROUTER: "FeeRouter",
  NEXT_PUBLIC_POR: "ProofOfReserves",
  NEXT_PUBLIC_ZAP: "LustreZap",
  NEXT_PUBLIC_TIMELOCK: "Timelock",
  NEXT_PUBLIC_GOVERNOR: "Governor",
  NEXT_PUBLIC_REFERRALS: "LustreReferrals",
  NEXT_PUBLIC_AIRDROP: "PointsAirdrop",
  NEXT_PUBLIC_MINING: "MerkleRewards",
};
// Set after phase 2 (DeployLstr), once $LSTR exists on hookit.fun.
const later = new Set(["LustreToken", "LustreStaking", "Timelock", "Governor", "PointsAirdrop"]);
for (const [env, key] of Object.entries(map)) {
  if (!d[key]) console.error(later.has(key) ? `not yet: ${key} (run DeployLstr after the hookit.fun launch)` : `missing ${key} in ${file}`);
  else console.log(`${env}=${d[key]}`);
}
if (block) console.log(`NEXT_PUBLIC_DEPLOY_BLOCK=${block}`);
