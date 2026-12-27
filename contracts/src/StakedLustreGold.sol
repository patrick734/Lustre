// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title Staked Lustre Gold (stLGOLD)
/// @notice ERC-4626 vault over LGOLD. Yield arrives as LGOLD (from the fee router or strategies)
///         and is unlocked linearly over 7 days after `report()`, so it can't be sandwiched.
///         LGOLD sent here directly counts only after `report()`.
contract StakedLustreGold is ERC4626 {
    uint256 public constant UNLOCK_PERIOD = 7 days;

    /// @notice LGOLD accounted for (deposits - withdrawals + reported profit).
    uint256 public accounted;
    /// @notice Profit still unlocking at `lastReport`.
    uint256 public lockedAtReport;
    uint64 public lastReport;

    event Reported(uint256 profit, uint256 lockedProfit);

    constructor(IERC20 lgold) ERC20("Staked Lustre Gold", "stLGOLD") ERC4626(lgold) {
        lastReport = uint64(block.timestamp);
    }

    /// @notice Profit not yet unlocked.
    function lockedProfit() public view returns (uint256) {
        uint256 elapsed = block.timestamp - lastReport;
        if (elapsed >= UNLOCK_PERIOD) return 0;
        return (lockedAtReport * (UNLOCK_PERIOD - elapsed)) / UNLOCK_PERIOD;
    }

    function totalAssets() public view override returns (uint256) {
        return accounted - lockedProfit();
    }

    /// @notice Start unlocking any LGOLD that arrived since the last report. Anyone can call.
    function report() external {
        uint256 bal = IERC20(asset()).balanceOf(address(this));
        uint256 profit = bal > accounted ? bal - accounted : 0;
        uint256 stillLocked = lockedProfit();
        accounted = bal;
        lockedAtReport = stillLocked + profit;
        lastReport = uint64(block.timestamp);
        emit Reported(profit, lockedAtReport);
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal override {
        super._deposit(caller, receiver, assets, shares);
        accounted += assets;
    }

    function _withdraw(address caller, address receiver, address owner, uint256 assets, uint256 shares)
        internal
        override
    {
        accounted -= assets;
        super._withdraw(caller, receiver, owner, assets, shares);
    }

    /// @dev Virtual shares guard against the first-depositor inflation attack.
    function _decimalsOffset() internal pure override returns (uint8) {
        return 6;
    }
}
