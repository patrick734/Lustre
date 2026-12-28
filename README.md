# Lustre — tokenized gold on Ink

1 LGOLD = 1 troy ounce of gold, backed 1:1 by XAUt0 and redeemable 1:1, with live on-chain proof of reserves.

```
points/      Lustre Points: time-weighted points from on-chain balances, referral bonus,
             airdrop and liquidity-mining Merkle trees
contracts/   Solidity (Foundry): LGOLD, stLGOLD, LSTR, sLSTR staking, fee router, proof of reserves,
             zap (ETH/USDT0 → LGOLD), fair-launch sale, points airdrop, merkle rewards, vesting, governor
web/         Next.js site: home, /app (mint, redeem, buy, earn, stake), /reserves dashboard, /points, /claim,
             /sale, /risks, /terms
             English, 简体中文, 繁體中文, 한국어; gold shown in oz, g, HK/TW tael, baht-weight, lượng or 돈
lustre-launch-plan.md   launch plan
```

## Contracts

| Contract | What it does |
|---|---|
| `LustreGold` (LGOLD) | Mint with XAUt0, redeem for XAUt0, 1:1 minus a fee (default 0.20%, hard cap 0.50%). No admin mint. Guardian can pause redemptions for at most 72 h, then must wait 72 h. `reserves()` is public. |
| `StakedLustreGold` (stLGOLD) | ERC-4626 vault on LGOLD. Income unlocks linearly over 7 days, so it can't be taken by a one-block deposit. |
| `LustreToken` (LSTR) | 100,000,000 fixed supply, ERC20Votes. |
| `LustreStaking` (sLSTR) | Non-transferable staked LSTR with votes. 7-day cooldown. Up to 6 reward tokens streamed over 7 days. |
| `FeeRouter` | Splits fees: 50% stakers / 0% stLGOLD / 30% treasury / 20% insurance (owner can change; must sum to 100%). `distribute()` is open to anyone. |
| `ProofOfReserves` | `snapshot()` at most hourly, open to anyone; stores issuer attestation links and hashes. |
| `LustreZap` | ETH or USDT0 → LGOLD (optionally → stLGOLD) through owner-allowed pools, with a min-out. `quote()` gives the exact result via `eth_call`. |
| `FairLaunchSale` | Fixed price, wallet cap, soft cap with full refunds, unsold tokens back to the treasury. |
| `PointsAirdrop`, `MerkleRewards` | Merkle claims: 25% at start + 75% over 90 days; cumulative reward roots behind a 24 h delay. |
| `LustreReferrals` | Each wallet can record who referred it, once. No owner. The points script reads its events. |
| `LustreVesting`, `LustreGovernor` | Cliff vesting (12 months, 3-month cliff); governor on sLSTR votes with a timelock. |

### Build and test

```
cd contracts
npm install
forge install foundry-rs/forge-std@v1.10.0 --no-git
forge test --offline
INK_RPC_URL=https://rpc-gel.inkonchain.com forge test
```

The second run adds the fork tests against real XAUt0, USDT0 and Velodrome Slipstream pools on Ink.

### Deploy

1. Copy `config/mainnet.example.json` to `config/mainnet.json` and fill in the Safe, guardian, treasury, insurance, marketing, updater, team and advisor addresses and the sale settings.
2. Import the deployer key into Foundry's keystore (never paste it anywhere else): `cast wallet import lustre-deployer --interactive`
3. `forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --account lustre-deployer --broadcast`
4. From the Safe, call `acceptOwnership()` on LGOLD, sLSTR staking and the Zap.

The script writes `deployments/<chainid>.json`.

## Points

```
cd points
npm install
cp config.example.json config.json
npm run points      # season so far -> out/points.json (run it hourly, e.g. from cron)
npm run airdrop     # after the season ends -> out/airdrop.json + root
npm run mining      # after each mining epoch -> out/mining.json + root
npm test
```

In `config.json`, set `fromBlock` to the deploy block and fill in `season`, `mining.start`, the `sources` and their rates, and `exclude`.

How points are counted:
- **Rate:** each source earns its rate per ounce per day, for every second it is held. The defaults are 100 for LGOLD and 150 for stLGOLD, valued in LGOLD.
- **Referrals:** a referrer gets `bonusBps` (10%) of what each invitee earns after the referral is saved on-chain, up to `maxBonusPoints`. Invitees under `minPoints` don't count, and invitees lose nothing.
- **Exclusions:** these never earn points:
  - every Lustre contract;
  - every address in the contracts' deploy config (owner, guardian, treasury, insurance, marketing, updater, team and advisor wallets);
  - every contract, unless it's on `allowContracts` (EIP-7702 wallets count as normal wallets);
  - anything listed in `exclude`.
- **Mining:** each finished epoch's emission is shared by that epoch's points. The amounts are cumulative, and the script refuses to publish a tree in which anyone's total would go down.

Publishing roots:
- **Airdrop:** the owner Safe calls `setRoot(root)` on `PointsAirdrop` once.
- **Mining:** the updater calls `proposeRoot(root)` on `MerkleRewards`, and anyone calls `activateRoot()` 24 hours later.
- **Proof files:** publish `out/airdrop.json` and `out/mining.json` too (for example, commit them), so anyone can check them. The web app reads them from `POINTS_DIR`, and `/claim` only lets a wallet claim when the file's root matches the root on-chain.

Not covered yet: concentrated-liquidity LP positions (NFTs). ERC-20 LP tokens can be added as a source.

## Web

```
cd web
npm install
cp .env.example .env.local
node scripts/env-from-deployment.mjs ../contracts/deployments/57073.json <deployBlock> >> .env.local
npm run build && npm start
```

Browser reads go through `/api/rpc`, a read-only proxy to `RPC_URL`. Transactions are signed in the visitor's wallet. `/api/history` indexes snapshots, mints, redeems, vault reports and fee distributions into `.data/history.json`.

Checks: `npm run typecheck`, `npm test`.

## Not built yet

- **Leverage vault:** needs Tydro to list LGOLD as collateral.
- **Delta-neutral funding vault:** needs a gold perpetual market on Nado.
- **Gold + Mag7 basket:** needs enough xStocks liquidity on Ink, plus eligibility checks.
- **Points for concentrated-liquidity LP positions (NFTs):** not counted yet.
- **Audits:** none yet. Don't deploy with real funds before an audit.

The Chinese and Korean copy needs a native-speaker review before launch.

## Liquidity warning

The XAUt0/USDT0 pool on Ink is small (about $21k when tested). In a fork test, 0.1 ETH through the Zap cost about 1.7% (fees included), 1,000 USDT0 about 1.5%, and about $4.8k lost about 70%. The app shows the quote and price impact, warns above 1%, and refuses orders above `NEXT_PUBLIC_MAX_IMPACT_PCT` (default 10%). Seed deeper liquidity before launch, and point large buyers to bridging XAUt0 and minting directly.

Lustre is independent software and is not affiliated with Ink, Kraken, Tydro, Nado, Backed/xStocks or Tether.
