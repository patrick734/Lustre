# Lustre ($LSTR): tokenized gold on Ink

Launch plan v1, 27 Dec 2026. Draft for the founding team. English, with 中文 and 한국어 copy.

> **Update, 28 Dec 2026: $LSTR launches on hookit.fun.** Lustre does not mint $LSTR and runs no sale of its own. The parts of this plan about the 100M fixed supply, the allocation table (section 2), `FairLaunchSale`, vesting and the "TGE" day are replaced by that launch; supply and distribution are whatever hookit.fun's launch gives. What stays: LGOLD, stLGOLD, proof of reserves, the fee router, Lustre Points, and staking, governance and the points airdrop, which are wired to the hookit.fun token after it is live (see the README, "Deploy", step 2).

> Lustre is an independent project. It is not affiliated with, endorsed by or operated by Ink, Kraken, Tydro, Nado, Backed/xStocks, Tether or Paxos. Every integration below is a proposal until that party confirms it in writing or by governance vote.

---

## 0. Before anything: names and prerequisites

### 0.1 Token names: one change to avoid confusion

In the brief, **"LSTR Gold"**, **"stLSTR"** and **"$LSTR"** sound like the same token. That creates three problems:
- "Stake $LSTR" (governance staking) and "stLSTR" (yield-bearing gold) are easy to mix up.
- Scammers will exploit the confusion.
- Lending markets, block explorers and translations will get it wrong.

This plan uses distinct symbols:

| Brief name | Product name (EN / 中文 / 한국어) | On-chain symbol | What it is |
|---|---|---|---|
| LSTR Gold | Lustre Gold / Lustre 黄金 / 러스터 골드 | **LGOLD** | 1:1 gold token (1 LGOLD = 1 troy oz) |
| stLSTR | Staked Lustre Gold / 生息黄金 / 스테이킹 골드 | **stLGOLD** | Yield-bearing LGOLD (ERC-4626) |
| $LSTR | Lustre / Lustre 治理代币 / 러스터 | **LSTR** | Governance and fee-share token, 100M fixed |
| (staked $LSTR) | Staked LSTR / 质押 LSTR / 스테이킹 LSTR | **sLSTR** | Staked governance token (non-transferable receipt) |

**Decided:** these symbols are final. Use them everywhere: contracts, website, posts, listings and translations.

### 0.2 Prerequisites (about 3–5 weeks before Day 0)

| # | Prerequisite | Why |
|---|---|---|
| 1 | **Backing asset:** XAUt0 (Tether's omnichain gold) or bridged PAXG. Confirm the official Ink address with the issuer, and check how much can be bought on Ink. | LGOLD wraps it 1:1. A wrong bridge address means unbacked tokens. Thin liquidity means bad zap fills. |
| 2 | **Legal opinions for each target market** (see 0.3). | The Asian focus changes who can join the sale and how you may market it. |
| 3 | **Two independent audits** with public reports. | No serious lending market lists an unaudited collateral token. |
| 4 | **Gold price oracle on Ink** (Chainlink, RedStone or Pyth XAU/USD). Confirm the feed and its heartbeat. | Vaults, dashboard and the Tydro listing need it. |
| 5 | **Tydro listing proposal** submitted. | Listing is Tydro's decision. Lustre can't "activate" it. |
| 6 | **Nado:** LGOLD as margin, and whether a XAU perp exists or is planned. | The funding vault needs a gold perp to be delta-neutral. |
| 7 | **Handles and domain:** @LustreOnInk (main), @LustreGoldCN (中文), @LustreGoldKR (한국어). Verified checkmarks. Also check on CoinGecko and CoinMarketCap that no other token already uses the ticker LSTR. | Search ranking, impersonation protection, ticker collisions. |
| 8 | **Native-speaker moderators:** 2 for 中文 (one Simplified, one Traditional), 1 for 한국어, 1 for SEA (English + Vietnamese or Bahasa). | Asian communities expect replies in their language within minutes, around the clock. |
| 9 | **Multisig + timelock** (3-of-5 Safe, 48 h) owning every admin role. | Trust, and Tydro will ask. |
| 10 | **Seed liquidity and market maker** agreed. | Decides how much buying and selling the pool absorbs on day one. |

### 0.3 Regulatory notes for Asian markets (confirm with counsel)

| Market | What to know | Likely approach |
|---|---|---|
| **Mainland China** | Crypto trading and promotion are prohibited (PBoC and others, 2021). | Exclude from the sale and the app. Chinese-language content targets Hong Kong, Taiwan, Singapore, Malaysia and the global Chinese-speaking audience, not mainland residents. |
| **Hong Kong** | SFC rules on offering and promoting virtual assets to the public. | Counsel review of HK-targeted marketing. Probably exclude from the token sale. |
| **South Korea** | Token sales (ICOs) by or to Koreans have been banned by the FSC since 2017. The Virtual Asset User Protection Act applies. | Exclude Korean residents from the $LSTR sale. Korean content about product use needs counsel review. |
| **Singapore** | MAS limits marketing of digital-token services to the general public. | No paid public ads or influencer campaigns aimed at Singapore. |
| **Vietnam, Thailand, Indonesia, Philippines** | Rules differ by country and are changing. | Per-country counsel check before paid KOL campaigns. |
| **United States** | Fee-sharing tokens may be securities. xStocks aren't available to US persons. | Exclude from the sale and the basket. |

**Paid posts:** every paid KOL post carries a clear label: **#ad / 广告 / 광고**.

---

## 1. One-pager

### Lustre: gold that works, on Ink · 让黄金在 Ink 上动起来 · Ink에서 일하는 금

**The problem.** Tokenized gold exists (XAUt, PAXG), but on most chains it just sits there: no yield, little DeFi use, and no connection to perps or tokenized stocks. Across Asia, gold is the asset families trust most, yet on-chain gold barely reaches DeFi there.

**The product.**

| Product | What it does |
|---|---|
| **LGOLD** | 1 LGOLD = 1 troy ounce of gold, redeemable 1:1 for the underlying tokenized gold (XAUt0 or PAXG), which is backed by allocated physical gold held by its issuer. |
| **stLGOLD** | Auto-compounding, yield-bearing LGOLD. |
| **Gold Vaults** | Deposit ETH, USDC or LGOLD to mint LGOLD, or open leveraged gold exposure. |
| **Delta-Neutral Funding Vault** | Holds spot LGOLD, shorts a gold perp on Nado, and collects funding when it's positive. |
| **Gold + Mag7 Basket** | LGOLD plus top xStocks in one click. |
| **Proof of Reserves dashboard** | Real-time and trilingual. Shows gold in **oz, grams, tael (两), Thai baht-weight (บาท) and Vietnamese lượng**: the units people in these markets actually buy gold in. |

**Why Ink.** Lending (Tydro), perps (Nado) and tokenized stocks (xStocks) on one OP Stack chain, with transactions that cost cents and settle in about 1 second. Gold is the missing safe-haven asset.

**Where the yield comes from.** Gold pays no yield by itself. stLGOLD earns from:
1. lending LGOLD on Tydro,
2. trading fees from LGOLD/ETH and LGOLD/USDC liquidity,
3. a share of mint/redeem fees,
4. optional $LSTR incentives.

The dashboard shows each source separately, and **incentives are never labelled "real yield"**.

**Revenue model.**

| Fee | Rate |
|---|---|
| Mint | 0.20% |
| Redeem | 0.20% |
| stLGOLD performance fee | 10% |
| Funding vault performance fee | 15% |
| Basket entry | 0.30% |

Fees split:

| Share | Goes to |
|---|---|
| 50% | sLSTR stakers |
| 30% | Treasury |
| 20% | Insurance fund |

**Week-1 targets, not promises:**
- $5–15M TVL
- 3,000+ depositing wallets, 40%+ of them from Asian communities, measured by referral source
- Tydro proposal live
- Funding vault capped at $2M

---

## 2. Tokenomics

**Fixed supply:** 100,000,000 $LSTR. No mint function exists after deployment.

| Allocation | % | Tokens | Unlocked at TGE | Vesting / release | Contract |
|---|---|---|---|---|---|
| Community & Liquidity | 40% | 40,000,000 | 13,000,000 | Breakdown below | Sale + LiquidityMining + POL |
| Ecosystem & Incentives | 20% | 20,000,000 | 0 | Governance-released Tydro/Nado reward matching, max 1,000,000 per month | EcosystemVault (timelocked) |
| Team | 15% | 15,000,000 | 0 | 3-month cliff, then linear to month 12 | VestingWallet × member |
| Treasury | 10% | 10,000,000 | 0 | Multisig + 48 h timelock, governance spend only | Treasury Safe |
| Marketing & Partnerships | 10% | 10,000,000 | 1,000,000 | 1M at TGE for launch, rest linear over 12 months. Split by region: 40% 中文, 25% 한국어, 20% SEA, 15% global | VestingWallet |
| Advisors & Early Contributors | 5% | 5,000,000 | 0 | 3-month cliff, then linear to month 12 | VestingWallet × advisor |
| **Total** | **100%** | **100,000,000** | **14,000,000 (14%)** | | |

**Community & Liquidity (40M) breakdown:**

| Bucket | Tokens | Release |
|---|---|---|
| Fair launch sale | 10,000,000 | 100% at TGE |
| Protocol-owned liquidity (LSTR/ETH) | 3,000,000 | Locked in the pool at TGE; the treasury holds the LP tokens |
| Liquidity mining (LP + stLGOLD) | 20,000,000 | 24 months, decaying: months 1–3 at 1.5M/month, months 4–12 at 0.8M/month, months 13–24 at about 0.29M/month |
| Launch points + referral airdrop | 5,000,000 | Claimable at TGE: 25% immediately, 75% linear over 3 months |
| Community reserve | 2,000,000 | Governance vote |

**Vesting: decided at 12 months** (3-month cliff, then linear to month 12) for the team and advisors. Unlock trackers will post this schedule in 中文 and 한국어, so publish it yourself first:
- **Month 3 cliff:** about 5M $LSTR (team 3.75M + advisors 1.25M) unlocks on day 1 of month 4.
- **Months 4–12:** about 1.67M $LSTR per month after that.
- **Where:** show the schedule on the dashboard, with links to the `VestingWallet` contracts.

**$LSTR utility**

| Utility | Mechanic |
|---|---|
| Fee share | Stake $LSTR and receive sLSTR. Earn 50% of protocol fees weekly, paid in **LGOLD + USDC** (real revenue, not newly printed tokens). 7-day unstake cooldown. |
| Yield boost | Up to 2.0× on your stLGOLD and funding vault **incentive** rewards, based on your sLSTR relative to your deposit. Underlying yield is never boosted. |
| Leverage tiers | Tier 1 (1×, no requirement). Tier 2 (up to 2× hedge notional) needs 5,000 sLSTR. Tier 3 (up to 3×) needs 25,000 sLSTR. |
| Governance | ERC20Votes + Governor + timelock: fee parameters within hard caps, new products, incentive budgets, treasury spending. |

**Hard caps in the code, which governance can't exceed:**
- mint/redeem fee ≤ 0.50%
- performance fees ≤ 20%
- max leverage 3×

---

## 3. Smart contract feature list

All contracts are Solidity 0.8.x with OpenZeppelin bases. Admin roles sit behind a Safe 3-of-5 plus a 48 h timelock. A 2-of-3 guardian can pause but can never move funds.

### 3.1 `LustreGold` (LGOLD): ERC-20 + permit
- `mint(amount)`: pulls the backing token (XAUt0 or PAXG) and mints LGOLD 1:1 minus the mint fee.
- `redeem(amount)`: burns LGOLD and returns the backing token 1:1 minus the redeem fee. **Redemption can't be paused for more than 72 h**; the code enforces it.
- **No owner mint.** The invariant `backing.balanceOf(this) >= totalSupply()` is checked after every call.
- Decimals mirror the backing token. Pick one backing asset; never mix.
- `setFee()` is bounded by the hard cap; use it for the 48-hour 0% launch window.
- `reserves()` view: backing held, supply, ratio.

### 3.2 `StakedLustreGold` (stLGOLD): ERC-4626
- Strategies, each with a governance cap:
  - **(a)** supply LGOLD on Tydro, after listing,
  - **(b)** a Uniswap V4 LGOLD/USDC concentrated position,
  - **(c)** the fee share.
- `harvest()` can be called by anyone, with a keeper tip. It takes the 10% performance fee.
- Keeps at least 10% idle for instant withdrawals; beyond that it unwinds the strategy.

### 3.3 `LustreZap`
- Swaps ETH or USDC to the backing token through an Ink DEX router, wraps it into LGOLD, and can deposit into stLGOLD, a vault or the basket in the same transaction.
- The user sets `minOut`. The UI shows price impact versus the oracle gold price.

### 3.4 `GoldLeverageVault`
- Loop: LGOLD supplied on Tydro, borrow USDC, buy LGOLD, re-supply. 1.5×, 2× and 3× tiers.
- Auto-deleverages when health factor < 1.25. Uses an oracle price plus a DEX TWAP sanity check.
- **Disabled until Tydro lists LGOLD.**

### 3.5 `DeltaNeutralFundingVault`: ERC-4626
- Holds spot LGOLD and an equal short in a **gold perp on Nado**, so net gold exposure ≈ 0. It earns funding when funding is positive, plus stLGOLD yield on the spot leg.
- A keeper rebalances when the hedge drifts by more than 2%. If funding stays negative for more than 72 h, the vault closes the hedge and parks in stLGOLD.
- **Shorting xStock perps against long gold is not delta-neutral.** It's a gold-versus-stocks bet. If it ships, it ships as a separate "Gold/Equity Spread" vault with its own risk label.
- Launch cap: $2M. It rises only by governance vote after 30 days of published live performance.
- **Ships only if Nado has a gold perp.**

### 3.6 `GoldEquityBasket` (Gold + Mag7)
- ERC-4626 basket. Default weights: 50% LGOLD plus 50% across AAPLx, MSFTx, NVDAx, GOOGLx, AMZNx, METAx and TSLAx. There is also an LGOLD + SPYx variant.
- Rebalanced monthly or when a weight drifts by more than 5%.
- Geofenced according to xStocks eligibility, with an on-chain allowlist if counsel requires it.

### 3.7 `LSTR` token
- ERC-20 + ERC20Votes + permit. The full 100M is minted once to the distribution contracts. There is no `mint` function.

### 3.8 Distribution
- **`VestingWallet`s** (OpenZeppelin) for the team, advisors and marketing. Schedules are public on-chain.
- **`FairLaunchSale`**: fixed price or LBP.
  - per-wallet cap
  - raise cap
  - refund if the minimum raise isn't met
  - jurisdiction attestation + front-end geofence
- **`LiquidityMining`**: MasterChef-style pools for LGOLD/ETH LP, LGOLD/USDC LP and stLGOLD. Before TGE it records **points**, which convert to $LSTR at TGE.
- **`PointsAndReferral`**:
  - Points are a Merkle-root snapshot of on-chain activity.
  - Referrers get 10% of their invitees' points; invitees lose nothing. Capped per referrer.
  - Sybil filters: minimum $50 deposit, minimum 48 h hold, wallet clustering. Korean and SEA airdrop-farming communities are large and well organised, so plan for heavy farming.

### 3.9 `LustreStaking` (sLSTR) + `FeeDistributor`
- Weekly epochs; payouts in LGOLD and USDC; 7-day cooldown. Exposes boost data to the reward contracts.

### 3.10 `ProofOfReserves`
- View: supply, backing held, ratio, the backing issuer's latest attestation URL and hash, and a Chainlink PoR feed if one exists.
- Emits `ReserveSnapshot` hourly through a keeper.

### 3.11 Governance
- OpenZeppelin Governor:
  - 1-day voting delay
  - 3-day voting period
  - 4% quorum
  - 48 h timelock
- Proposals are published in EN, 中文 and 한국어.

---

## 4. The 7-day launch calendar

### 4.1 Posting rules
- **Timing:** Asia first.

  | UTC | Asia time | Slot |
  |---|---|---|
  | 01:00 | 09:00 UTC+8 / 10:00 KST | Morning: Gold Flow |
  | 12:00 | 20:00 UTC+8 / 21:00 KST | Prime time: main post |
  | 15:00 | | EU/US: English recap |

- **Languages:**
  - Main account: English, with a 中文 reply under each post.
  - @LustreGoldCN: 中文 originals.
  - @LustreGoldKR: 한국어 originals.
  - Use Traditional Chinese (繁體) for HK/TW-targeted posts. The 中文 below is Simplified; have a native speaker adapt it to 繁體.
- **Hashtags:** 1–2 per post. The display name, bio and plain keywords drive search more than hashtags do.
  - EN: #Lustre plus one of #InkGold, #TokenizedGold or #LSTR.
  - 中文: #链上黄金 or #代币化黄金.
  - 한국어: #토큰화금.
- **Banned words in every language:**
  - EN: guaranteed, risk-free, 100x
  - 中文: 保本, 稳赚, 无风险, 必涨, 百倍
  - 한국어: 원금 보장, 무위험, 확정 수익, 무조건 상승
- **Partners:** never tag Ink, Kraken, Tydro or Nado as partners before they confirm.
- **Numbers:** every number links to the dashboard. Placeholders like [X] are filled from live data at posting time, never estimated.

### Day 0 (Mon): deploy + Proof of Reserves
**Ops:**
1. Deploy LGOLD, stLGOLD, Zap, LSTR, vesting, staking and ProofOfReserves on Ink mainnet.
2. Verify all contracts on the explorer.
3. Publish the addresses on the website in all three languages, and pin them.
4. Seed LGOLD/ETH and LGOLD/USDC Uniswap V4 pools, e.g. $250k per side.
5. Open the Telegram groups: EN, 中文 and 한국어. **Admins never DM first.** Use an anti-scam bot.

**Post 1, pinned (EN):**
> Gold just landed on Ink. 🟡
>
> Lustre Gold (LGOLD) = 1 oz of gold, redeemable 1:1, fully on-chain.
> Reserves: [X] oz · Supply: [X] LGOLD · Ratio: 100.00%
>
> Check it yourself in 5 seconds 👇 [dashboard]
> #Lustre #InkGold

**Post 1 (中文):**
> 黄金正式登陆 Ink 🟡
>
> Lustre 黄金（LGOLD）= 1 盎司黄金，可 1:1 赎回，全部链上可查。
> 储备：[X] 盎司 · 供应：[X] LGOLD · 储备率：100.00%
>
> 5 秒自己验证 👇 [仪表盘]
> #链上黄金

**Post 1 (한국어):**
> 금이 Ink에 상륙했습니다 🟡
>
> 러스터 골드(LGOLD) = 금 1온스, 1:1 상환 가능, 모든 것이 온체인.
> 준비금: [X]온스 · 공급량: [X] LGOLD · 준비율: 100.00%
>
> 5초 만에 직접 확인하세요 👇 [대시보드]
> #토큰화금

**Post 2, thread (EN):**
> How Lustre works:
> 1/ LGOLD wraps [XAUt0/PAXG] 1:1, so every LGOLD has gold behind it, checkable on-chain
> 2/ stLGOLD earns from real sources: lending, LP fees, protocol fees
> 3/ ETH or USDC → LGOLD in one click
> 4/ Contracts + audits: [links]
> 5/ This week: [calendar]
> 6/ What Lustre is NOT: no promised returns, no admin mint, no unbacked tokens.

**Post 2 (中文):**
> Lustre 怎么运作：
> 1/ LGOLD 1:1 封装 [XAUt0/PAXG]，每一枚 LGOLD 背后都有黄金，链上可查
> 2/ stLGOLD 的收益来自真实来源：借贷、流动性手续费、协议手续费
> 3/ ETH 或 USDC 一键换成 LGOLD
> 4/ 合约 + 审计报告：[链接]
> 5/ 本周日程：[链接]
> 6/ Lustre 不做的事：不承诺收益，没有管理员增发，没有无储备代币。

### Day 1 (Tue): early access + audits
**Ops:** allowlisted mint through referral codes, with a $250k cap. Publish the audit reports.

**Post (EN):**
> Day 1 · Gold Flow 🟡
> • [X] oz tokenized ([X] g)
> • [X] wallets
> • Reserve ratio: 100.00%. It will always say this, or the dashboard turns red.
> Audits: [link] · [link]
> #Lustre

**Post (中文):**
> 第 1 天 · 黄金流向 🟡
> • 已代币化 [X] 盎司（[X] 克）
> • [X] 个钱包
> • 储备率：100.00%——永远是这个数，否则仪表盘会直接变红报警
> 审计报告：[链接] · [链接]
> #链上黄金

**Video:** a 20-second real screen recording: wallet → ETH → LGOLD → dashboard updates. Make separate cuts with 中文 and 한국어 subtitles. No AI images.

### Day 2 (Wed): public mint, 0% fees for 48 h + points mining
**Ops:**
1. Public mint opens at 12:00 UTC, which is Asia prime time. The fee is 0% until Day 4, 12:00 UTC.
2. Liquidity mining starts in points mode.
3. Referral leaderboard goes live, with language tabs.

**Post (EN):**
> 0% mint fees. 48 hours. Starts now.
> ETH/USDC → LGOLD in one click on Ink.
> LP or stake → earn Lustre Points → $LSTR at TGE.
> Leaderboard: [link]
> #Lustre #TokenizedGold

**Post (中文):**
> 铸造 0 手续费，限时 48 小时，现在开始。
> 在 Ink 上一键把 ETH/USDC 换成 LGOLD。
> 提供流动性或质押 → 赚 Lustre 积分 → TGE 时兑换 $LSTR。
> 排行榜：[链接]
> #链上黄金

**Post (한국어):**
> 민팅 수수료 0%, 48시간 한정, 지금 시작합니다.
> Ink에서 ETH/USDC → LGOLD 원클릭 전환.
> 유동성 공급 또는 스테이킹 → 러스터 포인트 적립 → TGE 때 $LSTR로 전환.
> 리더보드: [링크]
> #토큰화금

**Referral post (EN / 中文):**
> Invite friends: they pay nothing extra, you get +10% of their points. [link]
>
> 邀请好友：好友零额外成本，你额外获得其积分的 10%。[链接]

### Day 3 (Thu): Gold Flow in local units + basket preview
**Ops:**
1. First daily Gold Flow chart (oz tokenized versus gold price), with unit toggles.
2. Basket preview, testnet or mainnet capped.
3. First Chinese-language X Space, 20:00 UTC+8.
4. First Korean Space, 21:00 KST.

**Post (EN):**
> Gold + Mag7 in one click.
> 50% LGOLD / 50% across 7 xStocks. One transaction, monthly rebalance, on Ink.
> Preview: [link] (xStocks eligibility rules apply)
> #Lustre #xStocks

**Post (中文):**
> 黄金 + 美股七巨头，一键配置。
> 50% LGOLD / 50% 分配到 7 只 xStocks。一笔交易，每月再平衡，全部在 Ink 上。
> 预览：[链接]（xStocks 有地区限制，以其规则为准）
> #链上黄金

**Local units post (中文, for HK/TW/SEA audiences):**
> 今天 Ink 上新增黄金：[X] 盎司 = [X] 克 = [X] 两
> 仪表盘支持 盎司 / 克 / 两 / 泰铢金 / 越南两（lượng）切换 👉 [链接]

### Day 4 (Fri): integrations + funding vault
**Ops:**
1. **Tydro:** if it has approved, announce LGOLD/stLGOLD as collateral. If not, post "proposal submitted" with the link.
2. **Nado:** the same rule.
3. **Funding vault:** launch with its $2M cap, **only if a Nado gold perp exists**.
4. **APY display:** the trailing 7-day realised funding rate, annualised, labelled "variable — can be negative" in all three languages.

**Post (EN):**
> Delta-Neutral Funding Vault is live (cap $2M).
> Long LGOLD spot + short gold perp = ~0 gold exposure, earning funding when it's positive.
> 7-day funding: [X]% APR, variable, can turn negative.
> Strategy, risks, contract: [link]
> #Lustre

**Post (中文):**
> Delta 中性资金费率金库上线（上限 200 万美元）。
> 现货 LGOLD 做多 + 黄金永续做空 = 黄金敞口约为 0，资金费率为正时赚取收益。
> 近 7 日资金费率：年化 [X]%，浮动，可能为负。
> 策略、风险和合约：[链接]
> #链上黄金

**Post (한국어):**
> 델타 뉴트럴 펀딩비 볼트 오픈 (한도 200만 달러).
> LGOLD 현물 롱 + 금 무기한 선물 숏 = 금 노출 약 0, 펀딩비가 양수일 때 수익.
> 최근 7일 펀딩비: 연 [X]%, 변동, 마이너스가 될 수 있음.
> 전략, 리스크, 컨트랙트: [링크]

**If Tydro hasn't listed yet (EN / 中文):**
> LGOLD collateral proposal submitted to Tydro: [link]. Listing is Tydro's decision. We'll post the moment it passes.
>
> 已向 Tydro 提交 LGOLD 抵押品上架提案：[链接]。是否上架由 Tydro 风控和治理决定，通过后第一时间同步。

### Day 5 (Sat): $LSTR fair launch
**Ops:**
- `FairLaunchSale` open for 24–48 h. Per-wallet cap, e.g. $2,000; raise cap published in advance.
- **Geofence:** US, mainland China, South Korea and others as counsel advises.
- **Venue:** run the sale through Lustre's own audited sale contract, or a launchpad that supports **existing tokens with custom vesting**. Ink launchpads that mint their own fixed-supply coins can't hold a 100M token with team, treasury and ecosystem allocations.

**Post (EN):**
> $LSTR fair launch is open.
> 100M fixed · 10M in this sale · team tokens locked on-chain (3-month cliff).
> Contract: [address]. Only this address.
> Tokenomics: [link] · Not available in restricted regions.
> #LSTR #Lustre

**Post (中文):**
> $LSTR 公平发售开启。
> 总量固定 1 亿 · 本轮发售 1000 万 · 团队代币链上锁仓（3 个月悬崖期）。
> 合约：[地址]——只认这一个地址。
> 代币经济：[链接] · 受限地区不可参与。

**Anti-scam post, pinned in every language:**
> EN: There is ONE $LSTR contract: [address]. We never DM first and never ask for your seed phrase or private key. Any other "LSTR" on Ink is not us.
>
> 中文：$LSTR 只有一个合约：[地址]。我们永远不会主动私信你，也绝不会索要助记词或私钥。Ink 上其他任何"LSTR"都不是我们。
>
> 한국어: $LSTR 컨트랙트는 단 하나입니다: [주소]. 저희는 절대 먼저 DM을 보내지 않으며 시드 문구나 개인 키를 요구하지 않습니다. Ink의 다른 "LSTR"은 저희와 무관합니다.

### Day 6 (Sun): TGE
**Ops:**
1. Sale closes and claims open.
2. Add protocol-owned LSTR/ETH liquidity.
3. Points convert to $LSTR (25% liquid, 75% over 3 months).
4. sLSTR staking opens and the first fee epoch starts.
5. Submit listings: DefiLlama, GeckoTerminal, CoinGecko, CoinMarketCap.
6. Korean data sites: request tracker listings on Korean data and research sites such as Xangle and CoinNess.

**Post (EN):**
> $LSTR is live. 🟡
> Stake → share 50% of protocol fees, paid in LGOLD + USDC.
> Week-1 fees so far: $[X], on-chain: [link]
> Claim points: [link]
> #LSTR #Lustre

**Post (中文):**
> $LSTR 正式上线 🟡
> 质押 → 分享 50% 协议手续费（以 LGOLD + USDC 发放）。
> 第一周至今手续费：$[X]，链上可查：[链接]
> 领取积分：[链接]

**Post (한국어):**
> $LSTR 출시 🟡
> 스테이킹하면 프로토콜 수수료의 50%를 LGOLD + USDC로 받습니다.
> 1주차 누적 수수료: $[X], 온체인 확인: [링크]
> 포인트 받기: [링크]

**About "Ink Points multipliers".** Only Ink can award Ink's own points, so announce that only if Ink confirms it. What Lustre controls:
- **2× Lustre Points** for wallets that also use LGOLD on Tydro or Nado, checked on-chain.
- A request to Ink's team for a co-marketing slot.

### Day 7 (Mon): week-1 report in three languages
**Ops:** publish the week-1 report as a PDF and a thread in EN, 中文 and 한국어:
- TVL
- oz tokenized
- wallets by region
- fees
- vault results, including bad days
- incidents

**Post (EN):**
> Lustre week 1, all on-chain:
> • [X] oz of gold on Ink
> • $[X] TVL · [X] wallets
> • $[X] fees, 50% to stakers
> • Reserve ratio every hour: 100.00%
> Next: Tydro collateral, leverage vault, Gold + Mag7.
> #Lustre #InkGold

**Post (中文):**
> Lustre 第一周，全部数据链上可查：
> • Ink 上 [X] 盎司黄金
> • TVL $[X] · [X] 个钱包
> • 手续费 $[X]，50% 分给质押者
> • 每小时储备率：100.00%
> 下一步：Tydro 抵押品、杠杆金库、黄金 + 七巨头篮子。

### Daily routine, all week

| Time (UTC) | 中文 / 한국어 | English |
|---|---|---|
| 01:00 | Gold Flow (oz, g, 两) | — |
| 12:00 | Main post, 中文 + 한국어 originals | Main post |
| 15:00 | — | Recap |

Also every day:
- Telegram replies within 10 minutes in every language.
- Leaderboard top-10 at 13:00 UTC.
- Daily scam-warning reminder in each Telegram group.

### 4.2 Regional channel plan

| Region | Channels | Content angle | KOL approach |
|---|---|---|---|
| 中文 (HK, TW, SG, MY, global) | X (@LustreGoldCN), Telegram 中文群, X Spaces 中文 | Gold as a store of value plus DeFi yield; transparency; units in 克 and 两 | Mid-tier Chinese CT analysts who cover RWA and DeFi; paid posts labelled 广告 |
| 한국어 | X (@LustreGoldKR), Telegram 한국방, Korean Spaces | Funding vault and leverage tiers (Korean traders favour perps); points leaderboard | Korean research/alpha accounts; no sale promotion to Korean residents; paid posts labelled 광고 |
| SEA (VN, TH, ID, PH) | Telegram, X, local Facebook crypto groups | Familiar gold units (Thai baht-weight, lượng), gold + US stocks basket | Local educators; per-country legal check first |
| Global EN | @LustreOnInk, Ink community channels | Composability with Tydro, Nado and xStocks | DeFi analysts, RWA newsletters |

**Optional seasonal hook.** Lunar New Year is 6 Feb 2027. A "开年金 / 새해 금" gold campaign in late January fits gold-buying culture.
- Use referral points, not random token giveaways.
- Red-packet (红包) giveaways attract bots.

---

## 5. Getting found in search

Goal: people searching **"gold Ink", "tokenized gold", "Lustre Ink", "链上黄金", "代币化黄金", "토큰화 금" or "금 토큰"** find @LustreOnInk in seconds.

| Lever | Setting |
|---|---|
| Display name | **Lustre · Gold on Ink \| 链上黄金** (X matches display names strongly) |
| Handle | @LustreOnInk, plus @LustreGoldCN and @LustreGoldKR, both linking back to the main account |
| Bio (under 160 characters) | `Tokenized gold on Ink · 链上黄金 · 토큰화 금 · 1 LGOLD = 1 oz, 1:1 redeemable · Live proof of reserves · Not affiliated with Ink/Kraken` |
| Pinned | The Day 0 Proof of Reserves post (EN), with the 中文 and 한국어 versions as replies |
| Plain-text keywords | Every post contains its language's search terms as words, not just hashtags: "gold on Ink / tokenized gold", "链上黄金 / 代币化黄金 / 黄金 RWA", "토큰화 금 / 금 토큰" |
| Website | `<title>` per language: "Lustre — Tokenized Gold on Ink", "Lustre — Ink 链上黄金", "Lustre — Ink 토큰화 금"; hreflang tags for en, zh-Hans, zh-Hant, ko |
| Listings | DefiLlama, GeckoTerminal, CoinGecko, CMC, Ink ecosystem page (apply), Korean tracker sites |
| Impersonation | Register @LustreInk, @Lustre_Ink, @LustreGold and the Chinese/Korean variants; report fakes the same day. Asian Telegram groups get cloned fast. |

---

## 6. Website copy and dashboard

### 6.1 Hero, in three languages

**EN**
> # Gold, on Ink.
> 1 LGOLD = 1 ounce of gold. Redeem 1:1 any time. Earn on it, borrow against it, hedge it, pair it with stocks, all on one chain.
> [Mint LGOLD] [Check reserves →]
> Live: [X] oz · Ratio 100.00% · TVL $[X]

**中文**
> # 黄金，上链 Ink。
> 1 LGOLD = 1 盎司黄金，随时 1:1 赎回。赚收益、做抵押、对冲、搭配美股，一条链全部搞定。
> [铸造 LGOLD] [查看储备 →]
> 实时：[X] 盎司 · 储备率 100.00% · TVL $[X]

**한국어**
> # 금, Ink 위에서.
> 1 LGOLD = 금 1온스. 언제든 1:1 상환. 수익 창출, 담보 대출, 헤지, 주식과 조합까지, 하나의 체인에서.
> [LGOLD 민팅] [준비금 확인 →]
> 실시간: [X]온스 · 준비율 100.00% · TVL $[X]

### 6.2 Why Lustre (EN; translate the same structure)
- **Backed, and you can check it.** Every LGOLD is backed by [XAUt0/PAXG], which is backed by allocated physical gold. The on-chain balance is public, updated every block, with a snapshot every hour.
- **Gold that earns.** stLGOLD earns from lending, liquidity and fees. Yield is shown by source, and incentives are shown separately.
- **Made for Ink DeFi.** Designed as collateral on Tydro and margin on Nado (pending their listings), and paired with xStocks.
- **No admin mint.** LGOLD only exists when gold is deposited. Audited and open source.

**中文:**
- **有储备，可验证。** 每枚 LGOLD 由 [XAUt0/PAXG] 支持，其背后是实物黄金。链上余额公开，每个区块更新，每小时快照。
- **会生息的黄金。** stLGOLD 收益来自借贷、流动性和手续费，按来源分别显示，激励单独列出。
- **为 Ink DeFi 而生。** 设计为 Tydro 抵押品和 Nado 保证金（待其上架），并可搭配 xStocks。
- **没有管理员增发。** 只有存入黄金才会铸造 LGOLD。合约已审计、开源。

### 6.3 Product cards
- **LGOLD**: mint and redeem gold 1:1.
- **stLGOLD**: "APY: [real]% + [incentive]% $LSTR".
- **Leverage Vault**: 1.5–3× gold, shown as "Coming when Tydro lists LGOLD" until then.
- **Funding Vault**: "7-day funding [X]%, variable, can be negative".
- **Gold + Mag7**: half gold, half US big tech, one click.

### 6.4 $LSTR section
> Fixed 100M supply. Stake for 50% of protocol fees, paid in LGOLD + USDC. Boost rewards. Vote on what comes next.
>
> 固定总量 1 亿。质押即可分享 50% 协议手续费（以 LGOLD + USDC 发放）、提升奖励、参与治理。
>
> 총 공급량 1억 개 고정. 스테이킹하면 프로토콜 수수료의 50%를 LGOLD + USDC로 받고, 보상을 부스트하고, 거버넌스에 참여합니다.

### 6.5 Footer
> Lustre is independent software, not affiliated with Ink, Kraken, Tydro, Nado, Backed/xStocks, Tether or Paxos. Not available in restricted regions. Digital assets are risky; read the risks.
>
> Lustre 为独立软件，与 Ink、Kraken、Tydro、Nado、Backed/xStocks、Tether、Paxos 均无关联。受限地区不可使用。数字资产风险很高，请先阅读风险说明。
>
> Lustre는 독립 소프트웨어이며 Ink, Kraken, Tydro, Nado, Backed/xStocks, Tether, Paxos와 무관합니다. 제한 지역에서는 이용할 수 없습니다. 디지털 자산은 위험하므로 리스크 안내를 먼저 읽어 주세요.

### 6.6 Brand
- **Palette:**
  - midnight ink `#1E1638`
  - violet `#6B4BFF`
  - lustre gold `#E9B949`
  - pale gold `#F7E7B0`
  - paper `#F8F6FF`
- **Mark:** a gold droplet with a single highlight, the "lustre".
- **Imagery:** licensed real gold photography, no AI images. Use your own purple, not Ink's brand assets.
- **Meme lines:**
  - "Gold doesn't sleep on Ink."
  - "黄金也要上链。"
  - "금도 이제 일한다."
  - 🟡 as the signature emoji in every post.

### 6.7 Dashboard: "Proof of Reserves" (loads in seconds)

**Speed:**
- Static page shell served from a CDN.
- Live numbers read straight from Ink RPC in the browser.
- A small indexer for history.
- Target: first numbers on screen in under 1.5 s on a mid-range phone.
- No wallet needed to view.

**Top row: 6 tiles:**

| Tile | Shows |
|---|---|
| Reserve ratio | **100.00%**. Green at ≥100%, red below, with the timestamp of the last snapshot. |
| Gold held | [X] in the selected unit, with a link to the contract balance on the explorer |
| LGOLD supply | [X] LGOLD |
| TVL | $[X] across all products |
| APYs | stLGOLD [real]% + [incentive]%; Funding Vault 7-day [X]% (variable) |
| $LSTR | Price, 24 h change, market cap, % staked |

**Controls:**
- **Language:** EN / 简体 / 繁體 / 한국어.
- **Units:**

  | Unit | Weight |
  |---|---|
  | troy oz | 31.1035 g |
  | gram | 1 g |
  | tael 两 (HK) | 37.429 g |
  | tael 兩 (TW) | 37.5 g |
  | Thai baht-weight บาท | 15.244 g |
  | Vietnamese lượng | 37.5 g |

- **Currency for reference prices:** USD, HKD, TWD, KRW, SGD, THB, VND. Labelled "reference only".

**Middle:**
- **Gold Flow chart:** daily tokenized gold (bars) against the XAU price (line), 7-day and 30-day.
- **Where LGOLD is used:** idle, stLGOLD, Tydro, Nado, LP, basket, funding vault.

**Bottom:**
- Hourly reserve snapshots, each with a transaction link.
- Issuer attestations: date, auditor, link, file hash.
- Audit reports.
- Fees this epoch and their split.
- All contract addresses with copy buttons.
- Multisig signers and timelock delay.

**Warning banner:** if any check fails (ratio below 100%, oracle stale, a pause active), a red banner explains it in the selected language.

---

## 7. Risks, disclaimers and reserve verification

### 7.1 How reserves are verified
1. **On-chain, anyone, anytime.** `LGOLD.reserves()` returns the backing token held and `totalSupply()`. The invariant `held ≥ supply` is enforced on every mint and redeem. The hourly `ReserveSnapshot` event keeps the history on-chain. The dashboard reads it live.
2. **No hidden minting.** The verified bytecode has no owner mint.
3. **Physical gold.** The gold behind XAUt/PAXG is held and attested by its issuer, not by Lustre.
   - Lustre links each new attestation with its date and file hash.
   - Lustre holds no physical gold. Claims about the bars depend on that issuer.
4. **Bridge.** If the backing token is bridged (for example XAUt0 via LayerZero OFT), the dashboard names the bridge and links to the issuer's official list of supported chains.
5. **Independent checks.** A third-party Dune dashboard, plus a bug bounty from Day 0.

### 7.2 Risk disclosures (EN; publish 中文 and 한국어 versions reviewed by counsel)
- **Not investment advice.** Nothing here promises returns. APYs are variable and can be zero; funding can be negative.
- **Smart contract risk.** Audits reduce risk but don't remove it. You can lose everything you deposit.
- **Backing asset risk.** LGOLD is only as good as [XAUt0/PAXG] and its issuer, custodian and bridge. The issuer can freeze addresses under its own policy.
- **Oracle risk.** Wrong or stale prices can cause bad liquidations.
- **Leverage risk.** The leverage vault can be liquidated in fast gold moves.
- **Funding vault risk.** Hedges drift, funding can stay negative, and the perp venue can fail, change rules or auto-deleverage. Delta-neutral does not mean risk-free.
- **Third-party risk.** Tydro, Nado, xStocks and DEXs are run by others. Lustre doesn't control their listings, parameters, outages or policies.
- **Eligibility.** xStocks and the $LSTR sale are not available in restricted regions, including the US, mainland China and South Korea (sale), and others per counsel.
- **$LSTR risk.**
  - The price can go to zero.
  - Fee share depends on real usage.
  - Unlocks follow the published schedule.
  - $LSTR may be a regulated instrument in some places.
- **No affiliation** with Ink, Kraken, Tydro, Nado, Backed, Tether or Paxos.

**Key lines in 中文 and 한국어 (for vault pages and the sale page):**
> 非投资建议。收益浮动，可能为零，资金费率可能为负。智能合约存在风险，您可能损失全部存入资产。LGOLD 的价值取决于 [XAUt0/PAXG] 及其发行方、托管方和跨链桥。受限地区不可参与。
>
> 투자 권유가 아닙니다. 수익률은 변동하며 0이 될 수 있고, 펀딩비는 마이너스가 될 수 있습니다. 스마트 컨트랙트 리스크로 예치 자산 전부를 잃을 수 있습니다. LGOLD의 가치는 [XAUt0/PAXG]와 그 발행사, 수탁사, 브리지에 달려 있습니다. 제한 지역에서는 참여할 수 없습니다.

### 7.3 Never do this, even under hypergrowth pressure
- Inflated or cherry-picked APYs, or incentives shown as real yield.
- Bought followers, fake engagement, wash trading or fake volume. All are visible on-chain and kill listings.
- Announcing Tydro, Nado, Ink or KOL partnerships before they're confirmed.
- Promising price moves: no 必涨 or 무조건 상승.
- Promoting the sale to excluded regions, or unlabelled paid KOL posts.
- Opening the funding vault without its cap, or the leverage vault before the Tydro listing.

---

## 8. Open decisions

1. ~~Symbols~~: decided on LGOLD / stLGOLD / sLSTR.
2. Backing asset: XAUt0 or PAXG.
3. ~~Team and advisor vesting~~: decided on 12 months (3-month cliff).
4. Sale format, caps and excluded regions (after counsel).
5. Seed liquidity size and market maker.
6. Whether the funding vault waits for a Nado gold perp.
7. Hire native reviewers for the 繁體 and 한국어 copy before anything goes live.
