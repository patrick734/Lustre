import { parseAbi } from "viem";

export const erc20Abi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function totalSupply() view returns (uint256)",
  "function decimals() view returns (uint8)",
]);

export const lgoldAbi = parseAbi([
  "function mint(uint256 amount, address to) returns (uint256)",
  "function redeem(uint256 amount, address to) returns (uint256)",
  "function reserves() view returns (uint256 held, uint256 supply, uint256 ratioBps)",
  "function mintFeeBps() view returns (uint16)",
  "function redeemFeeBps() view returns (uint16)",
  "function mintPaused() view returns (bool)",
  "function redeemPaused() view returns (bool)",
  "function redeemPausedUntil() view returns (uint64)",
  "function owner() view returns (address)",
  "function guardian() view returns (address)",
  "function feeRecipient() view returns (address)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "event Minted(address indexed by, address indexed to, uint256 backingIn, uint256 lgoldOut, uint256 fee)",
  "event Redeemed(address indexed by, address indexed to, uint256 lgoldIn, uint256 backingOut, uint256 fee)",
]);

export const vaultAbi = parseAbi([
  "function deposit(uint256 assets, address receiver) returns (uint256)",
  "function redeem(uint256 shares, address receiver, address owner) returns (uint256)",
  "function totalAssets() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function convertToAssets(uint256) view returns (uint256)",
  "function maxWithdraw(address) view returns (uint256)",
  "function lockedProfit() view returns (uint256)",
  "function report()",
  "event Reported(uint256 profit, uint256 lockedProfit)",
]);

export const stakingAbi = parseAbi([
  "function stake(uint256)",
  "function startCooldown(uint256)",
  "function withdraw()",
  "function claim()",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function getVotes(address) view returns (uint256)",
  "function cooldowns(address) view returns (uint128 amount, uint64 readyAt)",
  "function earned(address token, address user) view returns (uint256)",
  "function rewards(address token) view returns (uint256 rate, uint64 periodFinish, uint64 lastUpdate, uint256 perTokenStored)",
  "function rewardTokenCount() view returns (uint256)",
  "function rewardTokens(uint256) view returns (address)",
]);

export const feeRouterAbi = parseAbi([
  "function stakingBps() view returns (uint16)",
  "function vaultBps() view returns (uint16)",
  "function treasuryBps() view returns (uint16)",
  "function insuranceBps() view returns (uint16)",
  "function distribute(address token)",
  "event Distributed(address indexed token, uint256 toStaking, uint256 toVault, uint256 toTreasury, uint256 toInsurance)",
]);

export const porAbi = parseAbi([
  "function snapshot()",
  "function latest() view returns (uint64 time, uint128 held, uint128 supply, uint32 ratioBps)",
  "function snapshotCount() view returns (uint256)",
  "function attestationInfo() view returns (uint64 date, bytes32 fileHash, string url, string auditor)",
  "event ReserveSnapshot(uint256 indexed index, uint64 time, uint256 held, uint256 supply, uint256 ratioBps)",
]);

export const zapAbi = parseAbi([
  "function zapETH(address[] pools, uint256 minLgold, bool stake, address to) payable returns (uint256)",
  "function zap(address tokenIn, uint256 amountIn, address[] pools, uint256 minLgold, bool stake, address to) returns (uint256)",
  "function quote(address tokenIn, uint256 amountIn, address[] pools) returns (uint256)",
]);

export const poolAbi = parseAbi([
  "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16, uint16, uint16, bool)",
  "function token0() view returns (address)",
]);

export const saleAbi = parseAbi([
  "function buy(uint256 amount)",
  "function claim()",
  "function refund()",
  "function price() view returns (uint256)",
  "function tokensForSale() view returns (uint256)",
  "function softCap() view returns (uint256)",
  "function hardCap() view returns (uint256)",
  "function walletCap() view returns (uint256)",
  "function start() view returns (uint64)",
  "function end() view returns (uint64)",
  "function raised() view returns (uint256)",
  "function paid(address) view returns (uint256)",
  "function done(address) view returns (bool)",
  "function succeeded() view returns (bool)",
  "function payToken() view returns (address)",
  "function lstrFor(uint256) view returns (uint256)",
]);

export const timelockAbi = parseAbi(["function getMinDelay() view returns (uint256)"]);

export const referralsAbi = parseAbi([
  "function setReferrer(address referrer)",
  "function referrerOf(address) view returns (address)",
  "function inviteCount(address) view returns (uint256)",
]);

export const airdropAbi = parseAbi([
  "function claim(address account, uint256 total, bytes32[] proof) returns (uint256)",
  "function claimed(address) view returns (uint256)",
  "function vested(uint256 total) view returns (uint256)",
  "function root() view returns (bytes32)",
  "function start() view returns (uint64)",
]);

export const miningAbi = parseAbi([
  "function claim(address account, address token, uint256 cumulative, bytes32[] proof) returns (uint256)",
  "function claimed(address account, address token) view returns (uint256)",
  "function root() view returns (bytes32)",
  "function pendingRoot() view returns (bytes32)",
  "function pendingAt() view returns (uint64)",
  "function epoch() view returns (uint256)",
]);
