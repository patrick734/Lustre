// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title PointsAirdrop
/// @notice Lustre Points -> LSTR at TGE. 25% claimable at `start`, 75% vests linearly over 90 days.
///         The Merkle root can be set only once. Unclaimed LSTR can be swept to the treasury after one year.
contract PointsAirdrop is Ownable2Step {
    using SafeERC20 for IERC20;

    uint256 public constant INSTANT_BPS = 2500;
    uint256 public constant VEST = 90 days;
    uint256 public constant SWEEP_AFTER = 365 days;

    IERC20 public immutable lstr;
    address public immutable treasury;
    uint64 public immutable start;
    bytes32 public root;

    mapping(address => uint256) public claimed;

    event RootSet(bytes32 root);
    event Claimed(address indexed account, uint256 amount, uint256 totalClaimed);

    error RootAlreadySet();
    error BadProof();
    error Nothing();
    error TooEarly();

    constructor(IERC20 lstr_, address treasury_, address owner_, uint64 start_) Ownable(owner_) {
        lstr = lstr_;
        treasury = treasury_;
        start = start_;
    }

    function setRoot(bytes32 r) external onlyOwner {
        if (root != bytes32(0)) revert RootAlreadySet();
        root = r;
        emit RootSet(r);
    }

    function vested(uint256 total) public view returns (uint256) {
        if (block.timestamp < start) return 0;
        uint256 instant = (total * INSTANT_BPS) / 10_000;
        uint256 elapsed = block.timestamp - start;
        if (elapsed >= VEST) return total;
        return instant + ((total - instant) * elapsed) / VEST;
    }

    /// @dev Leaf = keccak256(bytes.concat(keccak256(abi.encode(account, total)))) (OpenZeppelin StandardMerkleTree format).
    function claim(address account, uint256 total, bytes32[] calldata proof) external returns (uint256 amount) {
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(account, total))));
        if (!MerkleProof.verifyCalldata(proof, root, leaf)) revert BadProof();
        amount = vested(total) - claimed[account];
        if (amount == 0) revert Nothing();
        claimed[account] += amount;
        lstr.safeTransfer(account, amount);
        emit Claimed(account, amount, claimed[account]);
    }

    function sweep() external {
        if (block.timestamp < start + SWEEP_AFTER) revert TooEarly();
        lstr.safeTransfer(treasury, lstr.balanceOf(address(this)));
    }
}
