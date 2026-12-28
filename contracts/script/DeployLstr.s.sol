// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";

import {LustreStaking} from "../src/LustreStaking.sol";
import {PointsAirdrop} from "../src/PointsAirdrop.sol";
import {LustreGovernor} from "../src/LustreGovernor.sol";

/// @notice Phase 2, after $LSTR has launched on hookit.fun. Set `lstr.token` in the config to the token
///         hookit.fun created, then:
///   CONFIG=config/mainnet.json forge script script/DeployLstr.s.sol --rpc-url ink --broadcast --account <name>
/// Deploys LSTR staking (fee share + votes), the timelock and governor, and the points airdrop, and adds
/// them to deployments/<chain>.json. The Safe then connects staking to the FeeRouter (printed at the end).
contract DeployLstr is Script {
    struct Cfg {
        address lstr;
        address usdt0;
        address owner;
        address treasury;
        address insurance;
        uint64 airdropStart;
        uint256 proposalThreshold;
        uint256 timelockDelay;
    }

    struct Out {
        LustreStaking staking;
        TimelockController timelock;
        LustreGovernor governor;
        PointsAirdrop airdrop;
    }

    function load(string memory path) internal view returns (Cfg memory c) {
        string memory j = vm.readFile(path);
        c.lstr = vm.parseJsonAddress(j, ".lstr.token");
        c.airdropStart = uint64(vm.parseJsonUint(j, ".lstr.airdropStart"));
        c.usdt0 = vm.parseJsonAddress(j, ".addresses.usdt0");
        c.owner = vm.parseJsonAddress(j, ".addresses.owner");
        c.treasury = vm.parseJsonAddress(j, ".addresses.treasury");
        c.insurance = vm.parseJsonAddress(j, ".addresses.insurance");
        c.proposalThreshold = vm.parseJsonUint(j, ".governance.proposalThreshold");
        c.timelockDelay = vm.parseJsonUint(j, ".governance.timelockDelay");
    }

    function run() external returns (Out memory o) {
        Cfg memory c = load(vm.envOr("CONFIG", string("config/mainnet.json")));
        string memory path = string.concat("deployments/", vm.envOr("DEPLOY_NAME", vm.toString(block.chainid)), ".json");
        string memory prev = vm.readFile(path);
        address lgold = vm.parseJsonAddress(prev, ".LustreGold");
        address st = vm.parseJsonAddress(prev, ".StakedLustreGold");
        address router = vm.parseJsonAddress(prev, ".FeeRouter");

        require(c.lstr != address(0) && c.lstr.code.length > 0, "set lstr.token to the hookit.fun token address");
        require(IERC20Metadata(c.lstr).decimals() == 18, "LSTR must have 18 decimals");
        require(IERC20(c.lstr).totalSupply() > 0, "LSTR has no supply");
        require(c.airdropStart != 0, "set lstr.airdropStart (unix time)");

        vm.startBroadcast();
        (, address me,) = vm.readCallers();
        o = deployAll(c, me, lgold, router);
        vm.stopBroadcast();

        string memory k = "d";
        vm.serializeJson(k, prev);
        vm.serializeAddress(k, "LustreToken", c.lstr);
        vm.serializeAddress(k, "LustreStaking", address(o.staking));
        vm.serializeAddress(k, "Timelock", address(o.timelock));
        vm.serializeAddress(k, "Governor", address(o.governor));
        string memory json = vm.serializeAddress(k, "PointsAirdrop", address(o.airdrop));
        vm.writeJson(json, path);
        console2.log("wrote", path);
        console2.log("Next, from the owner Safe:");
        console2.log("  1. LustreStaking.acceptOwnership()      ", address(o.staking));
        console2.log("  2. FeeRouter.setRecipients(staking, stLGOLD, treasury, insurance) on", router);
        console2.log("     staking", address(o.staking));
        console2.log("     stLGOLD", st);
        console2.log("  3. send LSTR to PointsAirdrop (then setRoot) and MerkleRewards for mining");
    }

    function deployAll(Cfg memory c, address me, address lgold, address router) internal returns (Out memory o) {
        o.staking = new LustreStaking(IERC20(c.lstr), me);
        o.staking.addRewardToken(lgold);
        o.staking.addRewardToken(c.usdt0);
        o.staking.setNotifier(router, true);

        // governance: votes = staked LSTR (the token itself needs no voting support)
        address[] memory proposers = new address[](0);
        address[] memory executors = new address[](1); // address(0) = anyone can execute
        o.timelock = new TimelockController(c.timelockDelay, proposers, executors, me);
        o.governor = new LustreGovernor(IVotes(address(o.staking)), o.timelock, c.proposalThreshold);
        o.timelock.grantRole(o.timelock.PROPOSER_ROLE(), address(o.governor));
        o.timelock.grantRole(o.timelock.CANCELLER_ROLE(), address(o.governor));
        o.timelock.grantRole(o.timelock.CANCELLER_ROLE(), c.owner);
        o.timelock.renounceRole(o.timelock.DEFAULT_ADMIN_ROLE(), me);

        o.airdrop = new PointsAirdrop(IERC20(c.lstr), c.treasury, c.owner, c.airdropStart);
        o.staking.transferOwnership(c.owner);
    }
}
