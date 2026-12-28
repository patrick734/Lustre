// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Stand-in for the $LSTR token launched on hookit.fun: a plain ERC20 with no votes,
///         permit or hooks, so the tests prove Lustre doesn't rely on any of those.
contract MockLSTR is ERC20 {
    constructor(address to, uint256 supply) ERC20("Lustre", "LSTR") {
        _mint(to, supply);
    }
}
