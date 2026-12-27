// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @dev Uniswap V3-style concentrated-liquidity pool (Velodrome Slipstream on Ink uses the same swap API).
interface ICLPool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data)
        external
        returns (int256 amount0, int256 amount1);
}

interface IWETH {
    function deposit() external payable;
}

interface IFeeView {
    function mintFeeBps() external view returns (uint16);
}

interface ILGOLD {
    function mint(uint256 amount, address to) external returns (uint256);
    function backing() external view returns (address);
}

/// @title LustreZap
/// @notice ETH or any token -> (swaps through allowed pools) -> backing gold -> LGOLD, optionally into stLGOLD,
///         in one transaction. Only pools the owner has allowed can be used, and the caller sets the minimum LGOLD out.
contract LustreZap is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint160 private constant MIN_SQRT_RATIO = 4295128739;
    uint160 private constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970342;

    ILGOLD public immutable lgold;
    IERC20 public immutable backing;
    IERC4626 public immutable stLgold;
    IWETH public immutable weth;

    mapping(address => bool) public allowedPool;
    address private _activePool;
    bool private _quoting;

    event PoolAllowed(address pool, bool allowed);
    event Zapped(address indexed user, address tokenIn, uint256 amountIn, uint256 lgoldOut, bool staked);

    error PoolNotAllowed();
    error BadPath();
    error Slippage();
    error BadCallback();
    error ZeroAmount();
    error QuoteResult(uint256 amountOut);

    constructor(ILGOLD lgold_, IERC4626 stLgold_, IWETH weth_, address owner_) Ownable(owner_) {
        lgold = lgold_;
        backing = IERC20(lgold_.backing());
        stLgold = stLgold_;
        weth = weth_;
    }

    function setPool(address pool, bool allowed) external onlyOwner {
        allowedPool[pool] = allowed;
        emit PoolAllowed(pool, allowed);
    }

    /// @notice Zap native ETH. `pools` must start with a WETH pool and end at the backing token.
    function zapETH(address[] calldata pools, uint256 minLgold, bool stake, address to)
        external
        payable
        nonReentrant
        returns (uint256)
    {
        if (msg.value == 0) revert ZeroAmount();
        weth.deposit{value: msg.value}();
        return _zap(address(weth), msg.value, pools, minLgold, stake, to);
    }

    /// @notice Zap an ERC-20 (e.g. USDT0). Pass an empty `pools` array when `tokenIn` is the backing token itself.
    function zap(address tokenIn, uint256 amountIn, address[] calldata pools, uint256 minLgold, bool stake, address to)
        external
        nonReentrant
        returns (uint256)
    {
        if (amountIn == 0) revert ZeroAmount();
        uint256 before = IERC20(tokenIn).balanceOf(address(this));
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        return _zap(tokenIn, IERC20(tokenIn).balanceOf(address(this)) - before, pools, minLgold, stake, to);
    }

    /// @notice Exact LGOLD out for `amountIn` of `tokenIn` along `pools`, after the mint fee.
    ///         Not a view: call it with eth_call (it simulates each swap and reverts inside).
    function quote(address tokenIn, uint256 amountIn, address[] calldata pools) external returns (uint256 lgoldOut) {
        address token = tokenIn;
        uint256 amount = amountIn;
        for (uint256 i; i < pools.length; ++i) {
            (token, amount) = _quoteHop(pools[i], token, amount);
        }
        if (token != address(backing)) revert BadPath();
        uint256 feeBps = IFeeView(address(lgold)).mintFeeBps();
        lgoldOut = amount - (amount * feeBps) / 10_000;
    }

    function _quoteHop(address pool, address tokenIn, uint256 amountIn) private returns (address tokenOut, uint256 out) {
        if (!allowedPool[pool]) revert PoolNotAllowed();
        address t0 = ICLPool(pool).token0();
        bool zeroForOne = tokenIn == t0;
        if (!zeroForOne && tokenIn != ICLPool(pool).token1()) revert BadPath();
        tokenOut = zeroForOne ? ICLPool(pool).token1() : t0;
        _activePool = pool;
        _quoting = true;
        try ICLPool(pool).swap(
            address(this),
            zeroForOne,
            int256(amountIn),
            zeroForOne ? MIN_SQRT_RATIO + 1 : MAX_SQRT_RATIO - 1,
            abi.encode(tokenIn, amountIn)
        ) {
            revert BadCallback(); // a quote swap must revert from the callback
        } catch (bytes memory reason) {
            _activePool = address(0);
            _quoting = false;
            if (reason.length != 36 || bytes4(reason) != QuoteResult.selector) {
                assembly {
                    revert(add(reason, 32), mload(reason))
                }
            }
            assembly {
                out := mload(add(reason, 36))
            }
        }
    }

    function _zap(address tokenIn, uint256 amountIn, address[] calldata pools, uint256 minLgold, bool stake, address to)
        private
        returns (uint256 out)
    {
        address token = tokenIn;
        uint256 amount = amountIn;
        for (uint256 i; i < pools.length; ++i) {
            (token, amount) = _swap(pools[i], token, amount);
        }
        if (token != address(backing)) revert BadPath();

        backing.forceApprove(address(lgold), amount);
        if (stake) {
            out = lgold.mint(amount, address(this));
            IERC20(address(lgold)).forceApprove(address(stLgold), out);
            stLgold.deposit(out, to);
        } else {
            out = lgold.mint(amount, to);
        }
        if (out < minLgold) revert Slippage();
        emit Zapped(msg.sender, tokenIn, amountIn, out, stake);
    }

    function _swap(address pool, address tokenIn, uint256 amountIn) private returns (address tokenOut, uint256 amountOut) {
        if (!allowedPool[pool]) revert PoolNotAllowed();
        address t0 = ICLPool(pool).token0();
        address t1 = ICLPool(pool).token1();
        bool zeroForOne;
        if (tokenIn == t0) {
            zeroForOne = true;
            tokenOut = t1;
        } else if (tokenIn == t1) {
            tokenOut = t0;
        } else {
            revert BadPath();
        }
        _activePool = pool;
        (int256 a0, int256 a1) = ICLPool(pool).swap(
            address(this),
            zeroForOne,
            int256(amountIn),
            zeroForOne ? MIN_SQRT_RATIO + 1 : MAX_SQRT_RATIO - 1,
            abi.encode(tokenIn)
        );
        _activePool = address(0);
        // The whole input must be used (no partial fills left behind in this contract).
        if (uint256(zeroForOne ? a0 : a1) != amountIn) revert Slippage();
        amountOut = uint256(-(zeroForOne ? a1 : a0));
    }

    /// @dev Pays the pool what it is owed for the swap in progress. Only the pool being swapped can call it.
    function uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes calldata data) external {
        if (msg.sender != _activePool || _activePool == address(0)) revert BadCallback();
        if (_quoting) {
            // Report the output; a partial fill (input not fully used, which `zap` would reject) reports 0.
            (, uint256 wantIn) = abi.decode(data, (address, uint256));
            (int256 inD, int256 outD) = amount0Delta > 0 ? (amount0Delta, amount1Delta) : (amount1Delta, amount0Delta);
            revert QuoteResult(uint256(inD) == wantIn ? uint256(-outD) : 0);
        }
        address tokenIn = abi.decode(data, (address));
        uint256 owedAmt = uint256(amount0Delta > 0 ? amount0Delta : amount1Delta);
        IERC20(tokenIn).safeTransfer(msg.sender, owedAmt);
    }

    receive() external payable {
        if (msg.sender != address(weth)) revert BadCallback();
    }
}
