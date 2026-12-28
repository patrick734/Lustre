# Deploying Lustre

Three parts:

1. **Contracts on Ink.** You sign with your own wallet; nobody else ever sees the key.
2. **The website on Vercel** (getlustre.xyz). It builds from this repo.
3. **An hourly GitHub Actions job** (`.github/workflows/points.yml`). It scores Lustre Points, publishes them for the site and, if you give it a keeper wallet, stores the hourly reserve snapshot and pays out fees.

## 1. Vercel (once)

1. Project → Settings → General → **Root Directory: `web`**.
2. Storage → Create → **Blob**. Choose private if asked, then connect it to this project. That adds `BLOB_READ_WRITE_TOKEN` to the project; the site keeps the reserves history and reads the points there, because Vercel doesn't keep files on disk.
3. Settings → Environment Variables (Production):
   - `RPC_URL` = `https://rpc-gel.inkonchain.com`
   - `NEXT_PUBLIC_SITE_URL` = `https://www.getlustre.xyz`

   Don't add contract addresses: they come from `web/src/lib/deployment.json`, which step 3 fills in.

## 2. GitHub (once)

Repository → Settings → Secrets and variables → Actions → New repository secret:

- `BLOB_READ_WRITE_TOKEN`: the same token, copied from the Vercel Blob store's page. The hourly job uses it to publish the points.
- `KEEPER_PRIVATE_KEY` (optional, recommended): a **brand-new wallet used for nothing else**, holding about 0.005 ETH on Ink. It has no special rights in the contracts; it only pays gas for the hourly `snapshot()` and `distribute()`. Without it, snapshots only happen when someone clicks "Take a snapshot" on /reserves.

## 3. Contracts (gold side)

Needs Foundry, and about 0.005 ETH on Ink in the deployer wallet. The deploy uses about 7M gas, which costs well under a cent at current Ink prices plus a small L1 data fee.

1. `contracts/config/mainnet.json`: copy `mainnet.example.json` and fill in owner, guardian, treasury, insurance and pointsUpdater.
2. Import the deployer key into Foundry's encrypted keystore. It asks for the key and a password; paste it there and nowhere else:
   `cast wallet import lustre-deployer --interactive`
3. Deploy:
   `cd contracts && forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --account lustre-deployer --broadcast`
4. From the owner Safe, call `acceptOwnership()` on **LustreGold** and **LustreZap** (addresses in `contracts/deployments/57073.json`).
5. Point the site and the job at the new contracts:
   `node web/scripts/sync-deployment.mjs`
   then commit `web/src/lib/deployment.json`, `contracts/deployments/57073.json`, `contracts/config/mainnet.json` and `points/config.json`, and push. Vercel redeploys on its own, and the hourly job starts on its next run. You can also start it by hand from the Actions tab.

## 4. Check

- getlustre.xyz/reserves shows the contracts and a 100% ratio once the first mint is in.
- Actions → points: the run is green and its log says `uploaded points/points.json`.
- Mint a small amount from the site, then redeem part of it.

## 5. After $LSTR launches on hookit.fun

See the README, "Deploy", step 2: set `lstr.token`, run `DeployLstr.s.sol`, do the Safe calls it prints, run `node web/scripts/sync-deployment.mjs` again, commit and push.
