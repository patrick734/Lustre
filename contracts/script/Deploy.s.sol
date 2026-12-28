// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";

import {LustreGold} from "../src/LustreGold.sol";
import {StakedLustreGold} from "../src/StakedLustreGold.sol";
import {FeeRouter, IStakingRewards, IReportingVault} from "../src/FeeRouter.sol";
import {ProofOfReserves, ILustreGold} from "../src/ProofOfReserves.sol";
import {LustreZap, ILGOLD, IWETH} from "../src/LustreZap.sol";
import {MerkleRewards} from "../src/MerkleRewards.sol";
import {LustreReferrals} from "../src/LustreReferrals.sol";

/// @notice Phase 1: the gold side. Needs no $LSTR, so it can go live before the token launches on hookit.fun.
///   CONFIG=config/mainnet.json forge script script/Deploy.s.sol --rpc-url ink --broadcast --account <name>
/// Until phase 2 (DeployLstr.s.sol) connects staking, the stakers' share of fees goes to the treasury.
/// After it runs, the owner Safe must call acceptOwnership() on LGOLD and the Zap.
contract Deploy is Script {
    struct Cfg {
        address backing;
        address weth;
        address owner;
        address guardian;
        address treasury;
        address insurance;
        address pointsUpdater;
        address[] zapPools;
    }

    struct Out {
        LustreGold lgold;
        StakedLustreGold st;
        FeeRouter router;
        ProofOfReserves por;
        LustreZap zap;
        MerkleRewards mining;
        LustreReferrals referrals;
    }

    function load(string memory path) internal view returns (Cfg memory c) {
        string memory j = vm.readFile(path);
        c.backing = vm.parseJsonAddress(j, ".addresses.backing");
        c.weth = vm.parseJsonAddress(j, ".addresses.weth");
        c.owner = vm.parseJsonAddress(j, ".addresses.owner");
        c.guardian = vm.parseJsonAddress(j, ".addresses.guardian");
        c.treasury = vm.parseJsonAddress(j, ".addresses.treasury");
        c.insurance = vm.parseJsonAddress(j, ".addresses.insurance");
        c.pointsUpdater = vm.parseJsonAddress(j, ".addresses.pointsUpdater");
        c.zapPools = vm.parseJsonAddressArray(j, ".zapPools");
    }

    function run() external returns (Out memory o) {
        Cfg memory c = load(vm.envOr("CONFIG", string("config/mainnet.json")));
        require(c.owner != address(0) && c.treasury != address(0) && c.insurance != address(0), "set owner/treasury/insurance");
        require(c.guardian != address(0) && c.pointsUpdater != address(0), "set guardian/pointsUpdater");
        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        o = deployAll(c, me);
        vm.stopBroadcast();
        write(o);
    }

    function deployAll(Cfg memory c, address me) internal returns (Out memory o) {
        o.lgold = new LustreGold(IERC20(c.backing), me, c.treasury, c.guardian);
        o.st = new StakedLustreGold(IERC20(address(o.lgold)));
        o.por = new ProofOfReserves(ILustreGold(address(o.lgold)), c.owner);
        o.zap = new LustreZap(ILGOLD(address(o.lgold)), IERC4626(address(o.st)), IWETH(c.weth), me);
        for (uint256 i; i < c.zapPools.length; ++i) o.zap.setPool(c.zapPools[i], true);

        o.router = new FeeRouter(c.owner, IStakingRewards(address(0)), IReportingVault(address(o.st)), c.treasury, c.insurance);
        o.lgold.setFeeRecipient(address(o.router));

        o.referrals = new LustreReferrals(); // public record, no owner
        o.mining = new MerkleRewards(c.owner, c.pointsUpdater); // pays any token; fund it with LSTR after launch

        o.lgold.transferOwnership(c.owner);
        o.zap.transferOwnership(c.owner);
    }

    function write(Out memory o) internal {
        string memory k = "d";
        vm.serializeAddress(k, "LustreGold", address(o.lgold));
        vm.serializeAddress(k, "StakedLustreGold", address(o.st));
        vm.serializeAddress(k, "FeeRouter", address(o.router));
        vm.serializeAddress(k, "ProofOfReserves", address(o.por));
        vm.serializeAddress(k, "LustreZap", address(o.zap));
        vm.serializeAddress(k, "MerkleRewards", address(o.mining));
        string memory json = vm.serializeAddress(k, "LustreReferrals", address(o.referrals));
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        vm.writeJson(json, path);
        console2.log("wrote", path);
    }
}
