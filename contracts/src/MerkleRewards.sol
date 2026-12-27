// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title MerkleRewards
/// @notice Liquidity-mining payouts. Each epoch the updater publishes a root of *cumulative* amounts
///         per account and token; accounts claim the difference. A new root waits 24 hours before it
///         becomes active, so a wrong root can be cancelled.
contract MerkleRewards is Ownable2Step {
    using SafeERC20 for IERC20;

    uint256 public constant DELAY = 24 hours;

    address public updater;
    bytes32 public root;
    bytes32 public pendingRoot;
    uint64 public pendingAt;
    uint256 public epoch;

    mapping(address => mapping(address => uint256)) public claimed; // account => token => cumulative claimed

    event RootProposed(bytes32 root, uint64 activeAt);
    event RootActivated(bytes32 root, uint256 epoch);
    event RootCancelled(bytes32 root);
    event Claimed(address indexed account, address indexed token, uint256 amount);
    event UpdaterSet(address updater);

    error NotUpdater();
    error NotReady();
    error BadProof();
    error Nothing();

    constructor(address owner_, address updater_) Ownable(owner_) {
        updater = updater_;
    }

    function setUpdater(address u) external onlyOwner {
        updater = u;
        emit UpdaterSet(u);
    }

    function proposeRoot(bytes32 r) external {
        if (msg.sender != updater && msg.sender != owner()) revert NotUpdater();
        pendingRoot = r;
        pendingAt = uint64(block.timestamp + DELAY);
        emit RootProposed(r, pendingAt);
    }

    function cancelRoot() external onlyOwner {
        emit RootCancelled(pendingRoot);
        pendingRoot = bytes32(0);
        pendingAt = 0;
    }

    function activateRoot() external {
        if (pendingRoot == bytes32(0) || block.timestamp < pendingAt) revert NotReady();
        root = pendingRoot;
        pendingRoot = bytes32(0);
        pendingAt = 0;
        emit RootActivated(root, ++epoch);
    }

    /// @dev Leaf = keccak256(bytes.concat(keccak256(abi.encode(account, token, cumulative)))).
    function claim(address account, address token, uint256 cumulative, bytes32[] calldata proof)
        external
        returns (uint256 amount)
    {
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(account, token, cumulative))));
        if (!MerkleProof.verifyCalldata(proof, root, leaf)) revert BadProof();
        amount = cumulative - claimed[account][token];
        if (amount == 0) revert Nothing();
        claimed[account][token] = cumulative;
        IERC20(token).safeTransfer(account, amount);
        emit Claimed(account, token, amount);
    }
}
