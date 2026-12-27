// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {VestingWallet} from "@openzeppelin/contracts/finance/VestingWallet.sol";
import {VestingWalletCliff} from "@openzeppelin/contracts/finance/VestingWalletCliff.sol";

/// @title LustreVesting
/// @notice Linear vesting from `start` over `duration`, nothing claimable before `start + cliff`.
///         Team/advisors: 12 months with a 3-month cliff (25% unlocks at the cliff, then monthly-linear).
contract LustreVesting is VestingWalletCliff {
    constructor(address beneficiary, uint64 start, uint64 duration, uint64 cliff)
        VestingWallet(beneficiary, start, duration)
        VestingWalletCliff(cliff)
    {}
}
