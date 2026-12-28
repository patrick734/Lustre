// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IGovernor} from "@openzeppelin/contracts/governance/IGovernor.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";

import {LustreGold} from "../src/LustreGold.sol";
import {StakedLustreGold} from "../src/StakedLustreGold.sol";
import {LustreToken} from "../src/LustreToken.sol";
import {LustreStaking} from "../src/LustreStaking.sol";
import {FeeRouter, IStakingRewards, IReportingVault} from "../src/FeeRouter.sol";
import {ProofOfReserves, ILustreGold} from "../src/ProofOfReserves.sol";
import {FairLaunchSale} from "../src/FairLaunchSale.sol";
import {PointsAirdrop} from "../src/PointsAirdrop.sol";
import {MerkleRewards} from "../src/MerkleRewards.sol";
import {LustreVesting} from "../src/LustreVesting.sol";
import {LustreGovernor} from "../src/LustreGovernor.sol";
import {LustreReferrals} from "../src/LustreReferrals.sol";

contract MockToken is ERC20 {
    uint8 private immutable d;

    constructor(string memory n, uint8 d_) ERC20(n, n) {
        d = d_;
    }

    function decimals() public view override returns (uint8) {
        return d;
    }

    function mint(address to, uint256 a) external {
        _mint(to, a);
    }
}

contract LustreTest is Test {
    MockToken gold; // stands in for XAUt0 (6 decimals, 1 token = 1 oz)
    MockToken usdt;
    LustreGold lgold;
    StakedLustreGold st;
    LustreToken lstr;
    LustreStaking staking;
    FeeRouter router;
    ProofOfReserves por;

    address owner = makeAddr("owner");
    address guardian = makeAddr("guardian");
    address treasury = makeAddr("treasury");
    address insurance = makeAddr("insurance");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    uint256 constant OZ = 1e6;

    function setUp() public {
        gold = new MockToken("XAUt0", 6);
        usdt = new MockToken("USDT0", 6);
        lgold = new LustreGold(IERC20(address(gold)), owner, treasury, guardian);
        st = new StakedLustreGold(IERC20(address(lgold)));
        lstr = new LustreToken(address(this));
        staking = new LustreStaking(IERC20(address(lstr)), owner);
        router = new FeeRouter(owner, IStakingRewards(address(staking)), IReportingVault(address(st)), treasury, insurance);
        por = new ProofOfReserves(ILustreGold(address(lgold)), owner);

        vm.startPrank(owner);
        lgold.setFeeRecipient(address(router));
        staking.addRewardToken(address(lgold));
        staking.addRewardToken(address(usdt));
        staking.setNotifier(address(router), true);
        vm.stopPrank();

        gold.mint(alice, 100 * OZ);
        gold.mint(bob, 100 * OZ);
        vm.prank(alice);
        gold.approve(address(lgold), type(uint256).max);
        vm.prank(bob);
        gold.approve(address(lgold), type(uint256).max);
    }

    // ------------------------------------------------------------------ LGOLD

    function test_mintRedeem_feesAndBacking() public {
        vm.prank(alice);
        uint256 out = lgold.mint(10 * OZ, alice);
        assertEq(out, 10 * OZ - (10 * OZ * 20) / 10_000); // 0.20% fee
        assertEq(lgold.balanceOf(address(router)), (10 * OZ * 20) / 10_000);
        (uint256 held, uint256 supply, uint256 ratio) = lgold.reserves();
        assertEq(held, 10 * OZ);
        assertEq(supply, 10 * OZ);
        assertEq(ratio, 10_000);
        assertEq(lgold.decimals(), 6);

        vm.prank(alice);
        uint256 back = lgold.redeem(5 * OZ, alice);
        assertEq(back, 5 * OZ - (5 * OZ * 20) / 10_000);
        (held, supply, ratio) = lgold.reserves();
        assertEq(held, supply);
        assertEq(ratio, 10_000);
    }

    function test_zeroFeeWindow() public {
        vm.prank(owner);
        lgold.setFees(0, 0);
        vm.prank(alice);
        assertEq(lgold.mint(3 * OZ, alice), 3 * OZ);
    }

    function test_feeCap() public {
        vm.prank(owner);
        vm.expectRevert(LustreGold.FeeTooHigh.selector);
        lgold.setFees(51, 0);
    }

    function test_onlyOwnerSetsFees() public {
        vm.prank(alice);
        vm.expectRevert();
        lgold.setFees(0, 0);
    }

    function test_redeemPauseIsCappedAndHasCooldown() public {
        vm.prank(alice);
        lgold.mint(10 * OZ, alice);

        vm.prank(guardian);
        vm.expectRevert(LustreGold.PauseCooldown.selector);
        lgold.pauseRedeem(73 hours);

        uint256 t0 = block.timestamp;
        vm.prank(guardian);
        lgold.pauseRedeem(72 hours);
        vm.prank(alice);
        vm.expectRevert(LustreGold.RedeemIsPaused.selector);
        lgold.redeem(1 * OZ, alice);

        // can't extend or re-pause straight after
        vm.warp(t0 + 72 hours);
        vm.prank(guardian);
        vm.expectRevert(LustreGold.PauseCooldown.selector);
        lgold.pauseRedeem(1 hours);

        vm.prank(alice);
        lgold.redeem(1 * OZ, alice); // works again

        vm.warp(t0 + 144 hours);
        vm.prank(guardian);
        lgold.pauseRedeem(1 hours); // allowed after the cooldown
    }

    function test_mintPause() public {
        vm.prank(guardian);
        lgold.setMintPaused(true);
        vm.prank(alice);
        vm.expectRevert(LustreGold.MintIsPaused.selector);
        lgold.mint(1 * OZ, alice);
    }

    function test_skimOnlyExcess() public {
        vm.prank(alice);
        lgold.mint(10 * OZ, alice);
        gold.mint(address(lgold), 2 * OZ); // donation
        vm.prank(owner);
        lgold.skim();
        (uint256 held, uint256 supply,) = lgold.reserves();
        assertEq(held, supply);
    }

    function testFuzz_alwaysBacked(uint96 a, uint96 b) public {
        uint256 x = bound(a, 1, 100 * OZ);
        vm.prank(alice);
        lgold.mint(x, alice);
        uint256 y = bound(b, 1, lgold.balanceOf(alice));
        vm.prank(alice);
        lgold.redeem(y, alice);
        (uint256 held, uint256 supply,) = lgold.reserves();
        assertGe(held, supply);
    }

    // ------------------------------------------------------------------ stLGOLD

    function test_vaultYieldUnlocksOver7Days() public {
        vm.prank(owner);
        lgold.setFees(0, 0);
        vm.startPrank(alice);
        lgold.mint(20 * OZ, alice);
        lgold.approve(address(st), type(uint256).max);
        st.deposit(10 * OZ, alice);
        vm.stopPrank();

        // yield arrives
        vm.prank(alice);
        lgold.transfer(address(st), 1 * OZ);
        assertEq(st.totalAssets(), 10 * OZ, "unreported yield doesn't count");
        uint256 t0 = block.timestamp;
        st.report();
        assertEq(st.totalAssets(), 10 * OZ, "just reported = fully locked");

        vm.warp(t0 + 3.5 days);
        assertApproxEqAbs(st.totalAssets(), 10.5e6, 2);
        vm.warp(t0 + 7 days);
        assertEq(st.totalAssets(), 11 * OZ);
        assertApproxEqAbs(st.maxWithdraw(alice), 11 * OZ, 2);
    }

    function test_vaultSandwichGetsNothing() public {
        vm.prank(owner);
        lgold.setFees(0, 0);
        vm.startPrank(alice);
        lgold.mint(20 * OZ, alice);
        lgold.approve(address(st), type(uint256).max);
        st.deposit(10 * OZ, alice);
        vm.stopPrank();
        vm.startPrank(bob);
        lgold.mint(50 * OZ, bob);
        lgold.approve(address(st), type(uint256).max);
        uint256 shares = st.deposit(50 * OZ, bob); // bob front-runs the fee drop
        vm.stopPrank();
        vm.prank(alice);
        lgold.transfer(address(st), 6 * OZ); // yield arrives...
        st.report(); // ...and is reported
        vm.prank(bob);
        uint256 back = st.redeem(shares, bob, bob); // bob leaves straight away
        assertLe(back, 50 * OZ, "no instant profit from the sandwich");
        vm.warp(block.timestamp + 7 days);
        assertApproxEqAbs(st.maxWithdraw(alice), 16 * OZ, 2); // the patient holder gets it all
    }

    // ------------------------------------------------------------------ staking + fee router

    function _stake(address who, uint256 amt) internal {
        lstr.transfer(who, amt);
        vm.startPrank(who);
        lstr.approve(address(staking), amt);
        staking.stake(amt);
        vm.stopPrank();
    }

    function test_feesFlowToStakersTreasuryInsurance() public {
        _stake(alice, 300e18);
        _stake(bob, 100e18);

        vm.prank(alice);
        lgold.mint(100 * OZ, alice); // fee 0.2 oz to router
        uint256 fee = (100 * OZ * 20) / 10_000;
        router.distribute(address(lgold));

        assertEq(lgold.balanceOf(treasury), (fee * 3000) / 10_000);
        assertEq(lgold.balanceOf(insurance), (fee * 2000) / 10_000);
        assertEq(lgold.balanceOf(address(staking)), (fee * 5000) / 10_000);

        vm.warp(block.timestamp + 7 days);
        uint256 toStakers = (fee * 5000) / 10_000;
        assertApproxEqAbs(staking.earned(address(lgold), alice), (toStakers * 3) / 4, 2);
        assertApproxEqAbs(staking.earned(address(lgold), bob), toStakers / 4, 2);

        vm.prank(alice);
        staking.claim();
        assertApproxEqAbs(lgold.balanceOf(alice), 100 * OZ - fee + (toStakers * 3) / 4, 2);
    }

    function test_noStakers_shareGoesToTreasury() public {
        vm.prank(alice);
        lgold.mint(100 * OZ, alice);
        uint256 fee = (100 * OZ * 20) / 10_000;
        router.distribute(address(lgold));
        assertEq(lgold.balanceOf(address(staking)), 0);
        assertEq(lgold.balanceOf(treasury) + lgold.balanceOf(insurance), fee);
    }

    function test_vaultShareOfFees() public {
        vm.prank(owner);
        router.setSplit(4000, 1000, 3000, 2000);
        _stake(alice, 1e18);
        vm.startPrank(alice);
        lgold.mint(50 * OZ, alice);
        lgold.approve(address(st), type(uint256).max);
        st.deposit(10 * OZ, alice);
        vm.stopPrank();
        uint256 fee = (50 * OZ * 20) / 10_000;
        router.distribute(address(lgold));
        vm.warp(block.timestamp + 7 days);
        assertApproxEqAbs(st.totalAssets(), 10 * OZ + (fee * 1000) / 10_000, 1);
    }

    function test_usdtRewards() public {
        _stake(alice, 1e18);
        usdt.mint(address(router), 1000e6);
        router.distribute(address(usdt));
        vm.warp(block.timestamp + 7 days);
        assertApproxEqAbs(staking.earned(address(usdt), alice), 500e6, 1);
    }

    function test_badSplitReverts() public {
        vm.prank(owner);
        vm.expectRevert(FeeRouter.BadSplit.selector);
        router.setSplit(5000, 0, 3000, 1000);
    }

    function test_cooldownAndNonTransferable() public {
        _stake(alice, 10e18);
        assertEq(staking.getVotes(alice), 10e18, "auto-delegated votes");

        vm.prank(alice);
        vm.expectRevert(LustreStaking.NonTransferable.selector);
        staking.transfer(bob, 1e18);

        vm.prank(alice);
        staking.startCooldown(4e18);
        assertEq(staking.balanceOf(alice), 6e18);
        assertEq(staking.getVotes(alice), 6e18);

        vm.prank(alice);
        vm.expectRevert(LustreStaking.NotReady.selector);
        staking.withdraw();

        vm.warp(block.timestamp + 7 days);
        vm.prank(alice);
        staking.withdraw();
        assertEq(lstr.balanceOf(alice), 4e18);
    }

    function test_onlyNotifiers() public {
        vm.prank(alice);
        vm.expectRevert(LustreStaking.NotNotifier.selector);
        staking.notifyReward(address(usdt), 1);
    }

    // ------------------------------------------------------------------ PoR

    function test_porSnapshots() public {
        vm.prank(alice);
        lgold.mint(10 * OZ, alice);
        por.snapshot();
        (uint64 t, uint128 held, uint128 supply, uint32 ratio) = por.latest();
        assertEq(t, block.timestamp);
        assertEq(held, 10 * OZ);
        assertEq(supply, 10 * OZ);
        assertEq(ratio, 10_000);
        vm.expectRevert(ProofOfReserves.TooSoon.selector);
        por.snapshot();
        vm.warp(block.timestamp + 1 hours);
        por.snapshot();
        assertEq(por.snapshotCount(), 2);
    }

    // ------------------------------------------------------------------ LSTR supply + vesting

    function test_fixedSupply() public view {
        assertEq(lstr.totalSupply(), 100_000_000e18);
    }

    function test_teamVesting_25pctAtCliff() public {
        uint64 start = uint64(block.timestamp);
        LustreVesting v = new LustreVesting(alice, start, 365 days, uint64(365 days / 4));
        lstr.transfer(address(v), 15_000_000e18);
        vm.warp(start + 365 days / 4 - 1);
        assertEq(v.releasable(address(lstr)), 0);
        vm.warp(start + 365 days / 4);
        assertEq(v.releasable(address(lstr)), 3_750_000e18);
        vm.warp(start + 365 days);
        assertEq(v.releasable(address(lstr)), 15_000_000e18);
    }

    // ------------------------------------------------------------------ sale

    function _sale(uint256 softCap) internal returns (FairLaunchSale s) {
        // 10M LSTR at 0.02 USDT0 each = 200k hard cap
        s = new FairLaunchSale(
            IERC20(address(lstr)),
            IERC20(address(usdt)),
            treasury,
            owner,
            0.02e6,
            10_000_000e18,
            softCap,
            2_000e6,
            uint64(block.timestamp + 1 hours),
            uint64(block.timestamp + 2 days)
        );
        lstr.transfer(address(s), 10_000_000e18);
        usdt.mint(alice, 5_000e6);
        usdt.mint(bob, 5_000e6);
        vm.prank(alice);
        usdt.approve(address(s), type(uint256).max);
        vm.prank(bob);
        usdt.approve(address(s), type(uint256).max);
    }

    function test_saleSuccess() public {
        FairLaunchSale s = _sale(1_000e6);
        vm.prank(alice);
        vm.expectRevert(FairLaunchSale.NotOpen.selector);
        s.buy(100e6);
        vm.warp(block.timestamp + 1 hours);
        vm.prank(alice);
        s.buy(2_000e6);
        vm.prank(alice);
        vm.expectRevert(FairLaunchSale.OverWalletCap.selector);
        s.buy(1);
        vm.prank(bob);
        s.buy(500e6);

        vm.warp(block.timestamp + 2 days);
        vm.prank(alice);
        s.claim();
        assertEq(lstr.balanceOf(alice), 100_000e18);
        s.settle();
        assertEq(usdt.balanceOf(treasury), 2_500e6);
        assertEq(lstr.balanceOf(treasury), 10_000_000e18 - 125_000e18);
        vm.prank(bob);
        s.claim();
        assertEq(lstr.balanceOf(bob), 25_000e18);
        assertEq(lstr.balanceOf(address(s)), 0);
    }

    function test_saleFailRefunds() public {
        FairLaunchSale s = _sale(50_000e6);
        vm.warp(block.timestamp + 1 hours);
        vm.prank(alice);
        s.buy(1_000e6);
        vm.warp(block.timestamp + 2 days);
        vm.prank(alice);
        vm.expectRevert(FairLaunchSale.Failed.selector);
        s.claim();
        vm.prank(alice);
        s.refund();
        assertEq(usdt.balanceOf(alice), 5_000e6);
        s.settle();
        assertEq(lstr.balanceOf(treasury), 10_000_000e18);
    }

    // ------------------------------------------------------------------ points airdrop + merkle rewards

    function _pair(bytes32 a, bytes32 b) internal pure returns (bytes32) {
        return a < b ? keccak256(abi.encode(a, b)) : keccak256(abi.encode(b, a));
    }

    function test_pointsAirdropVesting() public {
        uint64 start = uint64(block.timestamp + 1 days);
        PointsAirdrop d = new PointsAirdrop(IERC20(address(lstr)), treasury, owner, start);
        lstr.transfer(address(d), 5_000_000e18);
        bytes32 la = keccak256(bytes.concat(keccak256(abi.encode(alice, uint256(1000e18)))));
        bytes32 lb = keccak256(bytes.concat(keccak256(abi.encode(bob, uint256(3000e18)))));
        vm.prank(owner);
        d.setRoot(_pair(la, lb));
        bytes32[] memory pa = new bytes32[](1);
        pa[0] = lb;

        vm.expectRevert(PointsAirdrop.Nothing.selector);
        d.claim(alice, 1000e18, pa);

        vm.warp(start);
        d.claim(alice, 1000e18, pa);
        assertEq(lstr.balanceOf(alice), 250e18);
        vm.warp(start + 45 days);
        d.claim(alice, 1000e18, pa);
        assertEq(lstr.balanceOf(alice), 625e18);
        vm.warp(start + 90 days);
        d.claim(alice, 1000e18, pa);
        assertEq(lstr.balanceOf(alice), 1000e18);

        vm.expectRevert(PointsAirdrop.BadProof.selector);
        d.claim(alice, 2000e18, pa);
        vm.prank(owner);
        vm.expectRevert(PointsAirdrop.RootAlreadySet.selector);
        d.setRoot(bytes32(uint256(1)));
    }

    function test_merkleRewardsCumulative() public {
        MerkleRewards m = new MerkleRewards(owner, owner);
        lstr.transfer(address(m), 1_000e18);
        bytes32 la = keccak256(bytes.concat(keccak256(abi.encode(alice, address(lstr), uint256(100e18)))));
        bytes32 lb = keccak256(bytes.concat(keccak256(abi.encode(bob, address(lstr), uint256(50e18)))));
        vm.prank(owner);
        m.proposeRoot(_pair(la, lb));
        vm.expectRevert(MerkleRewards.NotReady.selector);
        m.activateRoot();
        vm.warp(block.timestamp + 24 hours);
        m.activateRoot();
        bytes32[] memory pa = new bytes32[](1);
        pa[0] = lb;
        m.claim(alice, address(lstr), 100e18, pa);
        assertEq(lstr.balanceOf(alice), 100e18);
        vm.expectRevert(MerkleRewards.Nothing.selector);
        m.claim(alice, address(lstr), 100e18, pa);
    }

    // ------------------------------------------------------------------ governance end to end

    function test_governanceChangesFeesThroughTimelock() public {
        address[] memory none = new address[](0);
        address[] memory anyone = new address[](1);
        anyone[0] = address(0);
        TimelockController tl = new TimelockController(48 hours, none, anyone, address(this));
        LustreGovernor gov = new LustreGovernor(IVotes(address(staking)), tl, 1_000e18);
        tl.grantRole(tl.PROPOSER_ROLE(), address(gov));
        tl.grantRole(tl.CANCELLER_ROLE(), address(gov));

        vm.prank(owner);
        lgold.transferOwnership(address(tl));
        // timelock accepts ownership through governance? Ownable2Step: accept via a timelock op
        bytes memory accept = abi.encodeWithSignature("acceptOwnership()");
        tl.grantRole(tl.PROPOSER_ROLE(), address(this));
        tl.schedule(address(lgold), 0, accept, bytes32(0), bytes32(0), 48 hours);
        vm.warp(block.timestamp + 48 hours);
        tl.execute(address(lgold), 0, accept, bytes32(0), bytes32(0));
        assertEq(lgold.owner(), address(tl));
        tl.revokeRole(tl.PROPOSER_ROLE(), address(this));

        _stake(alice, 5_000_000e18);
        vm.warp(block.timestamp + 1);

        address[] memory targets = new address[](1);
        targets[0] = address(lgold);
        uint256[] memory values = new uint256[](1);
        bytes[] memory calls = new bytes[](1);
        calls[0] = abi.encodeCall(LustreGold.setFees, (10, 10));
        string memory desc = "LIP-1: mint and redeem fees to 0.10%";

        vm.prank(alice);
        uint256 id = gov.propose(targets, values, calls, desc);
        vm.warp(block.timestamp + 1 days + 1);
        vm.prank(alice);
        gov.castVote(id, 1);
        vm.warp(block.timestamp + 3 days + 1);
        assertEq(uint256(gov.state(id)), uint256(IGovernor.ProposalState.Succeeded));
        gov.queue(targets, values, calls, keccak256(bytes(desc)));
        vm.warp(block.timestamp + 48 hours + 1);
        gov.execute(targets, values, calls, keccak256(bytes(desc)));
        assertEq(lgold.mintFeeBps(), 10);
        assertEq(lgold.redeemFeeBps(), 10);
    }

    function test_referrals() public {
        LustreReferrals r = new LustreReferrals();
        address carol = makeAddr("carol");

        vm.prank(alice);
        vm.expectRevert(LustreReferrals.BadReferrer.selector);
        r.setReferrer(alice); // self

        vm.prank(alice);
        vm.expectRevert(LustreReferrals.BadReferrer.selector);
        r.setReferrer(address(0));

        vm.prank(alice);
        r.setReferrer(bob);
        assertEq(r.referrerOf(alice), bob);
        assertEq(r.inviteCount(bob), 1);

        vm.prank(alice);
        vm.expectRevert(LustreReferrals.AlreadySet.selector);
        r.setReferrer(carol); // once only

        vm.prank(bob);
        vm.expectRevert(LustreReferrals.BadReferrer.selector);
        r.setReferrer(alice); // no two-way referral

        vm.prank(carol);
        r.setReferrer(bob);
        assertEq(r.inviteCount(bob), 2);
    }
}
