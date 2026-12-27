// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test, console2} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";

import {LustreGold} from "../src/LustreGold.sol";
import {StakedLustreGold} from "../src/StakedLustreGold.sol";
import {LustreZap, ILGOLD, IWETH} from "../src/LustreZap.sol";
import {ProofOfReserves, ILustreGold} from "../src/ProofOfReserves.sol";

/// Runs against real Ink mainnet state: INK_RPC_URL=https://rpc-gel.inkonchain.com forge test --match-contract Fork
contract ForkTest is Test {
    address constant XAUT0 = 0xF50258D3c1dd88946C567920B986A12e65b50dAc;
    address constant USDT0 = 0x0200C29006150606B650577BBE7B6248F58470c1;
    address constant WETH = 0x4200000000000000000000000000000000000006;
    address constant POOL_USDT0_XAUT0 = 0x2a487cFadb62E6b6C358DB1dFdF319B38b3c7a8d;
    address constant POOL_WETH_USDT0 = 0xaC7fC3e9b9d3377a90650fe62B858fF56bD841C9;

    LustreGold lgold;
    StakedLustreGold st;
    LustreZap zap;
    ProofOfReserves por;

    address owner = makeAddr("owner");
    address fees = makeAddr("fees");
    address alice = makeAddr("alice");

    function setUp() public {
        string memory rpc = vm.envOr("INK_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        lgold = new LustreGold(IERC20(XAUT0), owner, fees, owner);
        st = new StakedLustreGold(IERC20(address(lgold)));
        zap = new LustreZap(ILGOLD(address(lgold)), IERC4626(address(st)), IWETH(WETH), owner);
        por = new ProofOfReserves(ILustreGold(address(lgold)), owner);
        vm.startPrank(owner);
        zap.setPool(POOL_USDT0_XAUT0, true);
        zap.setPool(POOL_WETH_USDT0, true);
        vm.stopPrank();
    }

    function test_fork_mintRedeemRealXAUt0() public {
        deal(XAUT0, alice, 2e6); // 2 oz
        vm.startPrank(alice);
        IERC20(XAUT0).approve(address(lgold), type(uint256).max);
        uint256 out = lgold.mint(2e6, alice);
        assertEq(out, 2e6 - 4000);
        assertEq(lgold.decimals(), 6);
        uint256 back = lgold.redeem(1e6, alice);
        vm.stopPrank();
        assertEq(back, 1e6 - 2000);
        (uint256 held, uint256 supply, uint256 ratio) = lgold.reserves();
        assertEq(held, supply);
        assertEq(ratio, 10_000);
        por.snapshot();
        console2.log("XAUt0 held by LGOLD (micro-oz):", held);
    }

    function test_fork_quoteMatchesZap() public {
        address[] memory path = new address[](2);
        path[0] = POOL_WETH_USDT0;
        path[1] = POOL_USDT0_XAUT0;
        uint256 q = zap.quote(WETH, 0.2 ether, path);
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        uint256 out = zap.zapETH{value: 0.2 ether}(path, q, false, alice);
        assertEq(out, q, "quote is exact");
        // a huge order still "fills" at an absurd price: the quote shows it, so the app can show the impact
        address[] memory one = new address[](1);
        one[0] = POOL_USDT0_XAUT0;
        uint256 huge = zap.quote(USDT0, 50_000_000e6, one);
        assertLt(huge, IERC20(XAUT0).balanceOf(POOL_USDT0_XAUT0), "can't get more gold than the pool holds");
        console2.log("50M USDT0 would buy only (micro-oz):", huge);
    }

    function test_fork_zapUSDT0() public {
        deal(USDT0, alice, 1_000e6);
        address[] memory path = new address[](1);
        path[0] = POOL_USDT0_XAUT0;
        vm.startPrank(alice);
        IERC20(USDT0).approve(address(zap), type(uint256).max);
        uint256 out = zap.zap(USDT0, 1_000e6, path, 1, false, alice);
        vm.stopPrank();
        assertEq(lgold.balanceOf(alice), out);
        assertGt(out, 0);
        console2.log("1,000 USDT0 -> LGOLD (micro-oz):", out);
        (uint256 held, uint256 supply,) = lgold.reserves();
        assertEq(held, supply);
        assertEq(IERC20(USDT0).balanceOf(address(zap)), 0);
        assertEq(IERC20(XAUT0).balanceOf(address(zap)), 0);
    }

    function test_fork_zapETHIntoStLGOLD() public {
        vm.deal(alice, 1 ether);
        address[] memory path = new address[](2);
        path[0] = POOL_WETH_USDT0;
        path[1] = POOL_USDT0_XAUT0;
        vm.prank(alice);
        uint256 out = zap.zapETH{value: 0.1 ether}(path, 1, true, alice);
        assertGt(st.balanceOf(alice), 0);
        assertApproxEqAbs(st.maxWithdraw(alice), out, 1);
        console2.log("0.1 ETH -> LGOLD staked (micro-oz):", out);
        assertEq(IERC20(WETH).balanceOf(address(zap)), 0);
    }

    function test_fork_zapSlippageReverts() public {
        deal(USDT0, alice, 100e6);
        address[] memory path = new address[](1);
        path[0] = POOL_USDT0_XAUT0;
        vm.startPrank(alice);
        IERC20(USDT0).approve(address(zap), type(uint256).max);
        vm.expectRevert(LustreZap.Slippage.selector);
        zap.zap(USDT0, 100e6, path, 1e6, false, alice); // 100 USDT0 can't buy 1 oz
        vm.stopPrank();
    }

    function test_fork_unlistedPoolRejected() public {
        deal(USDT0, alice, 100e6);
        address[] memory path = new address[](1);
        path[0] = address(0xdead);
        vm.startPrank(alice);
        IERC20(USDT0).approve(address(zap), type(uint256).max);
        vm.expectRevert(LustreZap.PoolNotAllowed.selector);
        zap.zap(USDT0, 100e6, path, 0, false, alice);
        vm.stopPrank();
    }

    function test_fork_fakeCallbackRejected() public {
        vm.expectRevert(LustreZap.BadCallback.selector);
        zap.uniswapV3SwapCallback(1, 0, abi.encode(USDT0));
    }
}
