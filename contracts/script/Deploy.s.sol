// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";

import {LustreGold} from "../src/LustreGold.sol";
import {StakedLustreGold} from "../src/StakedLustreGold.sol";
import {LustreToken} from "../src/LustreToken.sol";
import {LustreStaking} from "../src/LustreStaking.sol";
import {FeeRouter, IStakingRewards, IReportingVault} from "../src/FeeRouter.sol";
import {ProofOfReserves, ILustreGold} from "../src/ProofOfReserves.sol";
import {LustreZap, ILGOLD, IWETH} from "../src/LustreZap.sol";
import {FairLaunchSale} from "../src/FairLaunchSale.sol";
import {PointsAirdrop} from "../src/PointsAirdrop.sol";
import {MerkleRewards} from "../src/MerkleRewards.sol";
import {LustreReferrals} from "../src/LustreReferrals.sol";
import {LustreVesting} from "../src/LustreVesting.sol";
import {LustreGovernor} from "../src/LustreGovernor.sol";

/// @notice Deploys Lustre and distributes all 100M LSTR per the tokenomics table.
///   CONFIG=config/mainnet.json forge script script/Deploy.s.sol --rpc-url ink --broadcast --account <name>
/// After it runs, the owner Safe must call acceptOwnership() on LGOLD, sLSTR, FeeRouter, PoR and Zap.
contract Deploy is Script {
    uint256 constant M = 1_000_000e18;
    uint64 constant YEAR = 365 days;

    struct Cfg {
        address backing;
        address usdt0;
        address weth;
        address owner;
        address guardian;
        address treasury;
        address insurance;
        address marketing;
        address pointsUpdater;
        address[] zapPools;
        uint64 tge;
        address[] teamWallets;
        uint256[] teamAmounts;
        address[] advisorWallets;
        uint256[] advisorAmounts;
        uint256 salePrice;
        uint256 saleSoftCap;
        uint256 saleWalletCap;
        uint64 saleStart;
        uint64 saleEnd;
        uint256 proposalThreshold;
        uint256 timelockDelay;
    }

    struct Out {
        LustreGold lgold;
        StakedLustreGold st;
        LustreToken lstr;
        LustreStaking staking;
        FeeRouter router;
        ProofOfReserves por;
        LustreZap zap;
        FairLaunchSale sale;
        PointsAirdrop airdrop;
        MerkleRewards mining;
        LustreReferrals referrals;
        TimelockController timelock;
        LustreGovernor governor;
        LustreVesting ecosystem;
        LustreVesting marketingVest;
    }

    function load(string memory path) internal view returns (Cfg memory c) {
        string memory j = vm.readFile(path);
        c.backing = vm.parseJsonAddress(j, ".addresses.backing");
        c.usdt0 = vm.parseJsonAddress(j, ".addresses.usdt0");
        c.weth = vm.parseJsonAddress(j, ".addresses.weth");
        c.owner = vm.parseJsonAddress(j, ".addresses.owner");
        c.guardian = vm.parseJsonAddress(j, ".addresses.guardian");
        c.treasury = vm.parseJsonAddress(j, ".addresses.treasury");
        c.insurance = vm.parseJsonAddress(j, ".addresses.insurance");
        c.marketing = vm.parseJsonAddress(j, ".addresses.marketing");
        c.pointsUpdater = vm.parseJsonAddress(j, ".addresses.pointsUpdater");
        c.zapPools = vm.parseJsonAddressArray(j, ".zapPools");
        c.tge = uint64(vm.parseJsonUint(j, ".tge"));
        c.teamWallets = vm.parseJsonAddressArray(j, ".team.wallets");
        c.teamAmounts = vm.parseJsonUintArray(j, ".team.amounts");
        c.advisorWallets = vm.parseJsonAddressArray(j, ".advisors.wallets");
        c.advisorAmounts = vm.parseJsonUintArray(j, ".advisors.amounts");
        c.salePrice = vm.parseJsonUint(j, ".sale.price");
        c.saleSoftCap = vm.parseJsonUint(j, ".sale.softCap");
        c.saleWalletCap = vm.parseJsonUint(j, ".sale.walletCap");
        c.saleStart = uint64(vm.parseJsonUint(j, ".sale.start"));
        c.saleEnd = uint64(vm.parseJsonUint(j, ".sale.end"));
        c.proposalThreshold = vm.parseJsonUint(j, ".governance.proposalThreshold");
        c.timelockDelay = vm.parseJsonUint(j, ".governance.timelockDelay");
    }

    function check(Cfg memory c) internal pure {
        require(c.owner != address(0) && c.treasury != address(0) && c.insurance != address(0), "set owner/treasury/insurance");
        require(c.marketing != address(0) && c.guardian != address(0), "set marketing/guardian");
        require(c.tge != 0, "set tge (unix time)");
        require(c.saleStart != 0 && c.saleEnd > c.saleStart, "set sale start/end");
        require(c.teamWallets.length == c.teamAmounts.length && c.teamWallets.length > 0, "team wallets/amounts");
        require(c.advisorWallets.length == c.advisorAmounts.length && c.advisorWallets.length > 0, "advisor wallets/amounts");
        uint256 t;
        for (uint256 i; i < c.teamAmounts.length; ++i) t += c.teamAmounts[i];
        require(t == 15_000_000, "team amounts (whole LSTR) must sum to 15,000,000");
        t = 0;
        for (uint256 i; i < c.advisorAmounts.length; ++i) t += c.advisorAmounts[i];
        require(t == 5_000_000, "advisor amounts (whole LSTR) must sum to 5,000,000");
    }

    function run() external returns (Out memory o) {
        Cfg memory c = load(vm.envOr("CONFIG", string("config/mainnet.json")));
        check(c);
        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        o = deployAll(c, me);
        vm.stopBroadcast();
        write(o);
    }

    function deployAll(Cfg memory c, address me) internal returns (Out memory o) {
        // ---- gold side
        o.lgold = new LustreGold(IERC20(c.backing), me, c.treasury, c.guardian);
        o.st = new StakedLustreGold(IERC20(address(o.lgold)));
        o.por = new ProofOfReserves(ILustreGold(address(o.lgold)), c.owner);
        o.zap = new LustreZap(ILGOLD(address(o.lgold)), IERC4626(address(o.st)), IWETH(c.weth), me);
        for (uint256 i; i < c.zapPools.length; ++i) o.zap.setPool(c.zapPools[i], true);

        // ---- points: public referral record (no owner)
        o.referrals = new LustreReferrals();

        // ---- token + staking + fees
        o.lstr = new LustreToken(me);
        o.staking = new LustreStaking(IERC20(address(o.lstr)), me);
        o.router = new FeeRouter(c.owner, IStakingRewards(address(o.staking)), IReportingVault(address(o.st)), c.treasury, c.insurance);
        o.staking.addRewardToken(address(o.lgold));
        o.staking.addRewardToken(c.usdt0);
        o.staking.setNotifier(address(o.router), true);
        o.lgold.setFeeRecipient(address(o.router));

        // ---- governance (votes = staked LSTR)
        address[] memory proposers = new address[](0);
        address[] memory executors = new address[](1); // address(0) = anyone can execute
        o.timelock = new TimelockController(c.timelockDelay, proposers, executors, me);
        o.governor = new LustreGovernor(IVotes(address(o.staking)), o.timelock, c.proposalThreshold);
        o.timelock.grantRole(o.timelock.PROPOSER_ROLE(), address(o.governor));
        o.timelock.grantRole(o.timelock.CANCELLER_ROLE(), address(o.governor));
        o.timelock.grantRole(o.timelock.CANCELLER_ROLE(), c.owner); // the Safe can cancel a malicious proposal
        o.timelock.renounceRole(o.timelock.DEFAULT_ADMIN_ROLE(), me);

        // ---- LSTR distribution (100M)
        IERC20 lstr = IERC20(address(o.lstr));
        // Community & Liquidity 40M
        o.sale = new FairLaunchSale(
            lstr, IERC20(c.usdt0), c.treasury, c.owner, c.salePrice, 10 * M, c.saleSoftCap, c.saleWalletCap, c.saleStart, c.saleEnd
        );
        lstr.transfer(address(o.sale), 10 * M); //  10M fair launch
        lstr.transfer(c.treasury, 3 * M); //         3M protocol-owned liquidity (paired at TGE)
        o.mining = new MerkleRewards(c.owner, c.pointsUpdater);
        lstr.transfer(address(o.mining), 20 * M); // 20M liquidity mining (24-month decaying schedule, off-chain roots)
        o.airdrop = new PointsAirdrop(lstr, c.treasury, c.owner, c.tge);
        lstr.transfer(address(o.airdrop), 5 * M); //  5M points + referral airdrop (25% at TGE, 75% over 90 days)
        lstr.transfer(address(o.timelock), 2 * M); // 2M community reserve (governance)
        // Ecosystem & Incentives 20M: max 1M per 30 days, to the timelock
        o.ecosystem = new LustreVesting(address(o.timelock), c.tge, 600 days, 0);
        lstr.transfer(address(o.ecosystem), 20 * M);
        // Team 15M and advisors 5M: 12 months linear, 3-month cliff
        for (uint256 i; i < c.teamWallets.length; ++i) {
            LustreVesting v = new LustreVesting(c.teamWallets[i], c.tge, YEAR, YEAR / 4);
            lstr.transfer(address(v), c.teamAmounts[i] * 1e18);
            console2.log("team vesting", c.teamWallets[i], address(v), c.teamAmounts[i]);
        }
        for (uint256 i; i < c.advisorWallets.length; ++i) {
            LustreVesting v = new LustreVesting(c.advisorWallets[i], c.tge, YEAR, YEAR / 4);
            lstr.transfer(address(v), c.advisorAmounts[i] * 1e18);
            console2.log("advisor vesting", c.advisorWallets[i], address(v), c.advisorAmounts[i]);
        }
        // Treasury 10M: the timelock (governance spends it)
        lstr.transfer(address(o.timelock), 10 * M);
        // Marketing 10M: 1M at TGE, 9M linear over 12 months
        lstr.transfer(c.marketing, 1 * M);
        o.marketingVest = new LustreVesting(c.marketing, c.tge, YEAR, 0);
        lstr.transfer(address(o.marketingVest), 9 * M);
        require(lstr.balanceOf(me) == 0, "all LSTR distributed");

        // ---- hand admin to the Safe (it must acceptOwnership on each)
        o.lgold.transferOwnership(c.owner);
        o.staking.transferOwnership(c.owner);
        o.zap.transferOwnership(c.owner);
    }

    function write(Out memory o) internal {
        string memory k = "d";
        vm.serializeAddress(k, "LustreGold", address(o.lgold));
        vm.serializeAddress(k, "StakedLustreGold", address(o.st));
        vm.serializeAddress(k, "LustreToken", address(o.lstr));
        vm.serializeAddress(k, "LustreStaking", address(o.staking));
        vm.serializeAddress(k, "FeeRouter", address(o.router));
        vm.serializeAddress(k, "ProofOfReserves", address(o.por));
        vm.serializeAddress(k, "LustreZap", address(o.zap));
        vm.serializeAddress(k, "FairLaunchSale", address(o.sale));
        vm.serializeAddress(k, "PointsAirdrop", address(o.airdrop));
        vm.serializeAddress(k, "MerkleRewards", address(o.mining));
        vm.serializeAddress(k, "LustreReferrals", address(o.referrals));
        vm.serializeAddress(k, "Timelock", address(o.timelock));
        vm.serializeAddress(k, "Governor", address(o.governor));
        vm.serializeAddress(k, "EcosystemVesting", address(o.ecosystem));
        string memory json = vm.serializeAddress(k, "MarketingVesting", address(o.marketingVest));
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        vm.writeJson(json, path);
        console2.log("wrote", path);
    }
}
