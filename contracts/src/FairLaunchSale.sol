// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title FairLaunchSale
/// @notice Fixed-price LSTR sale paid in a stablecoin (USDT0). Per-wallet cap, hard cap, soft cap.
///         Below the soft cap at the end, everyone gets a full refund. Above it, buyers claim LSTR
///         and the raise and unsold LSTR go to the treasury.
contract FairLaunchSale is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable lstr;
    IERC20 public immutable payToken;
    address public immutable treasury;
    uint256 public immutable price; // payToken units per 1e18 LSTR
    uint256 public immutable tokensForSale; // LSTR (18 decimals)
    uint256 public immutable softCap; // payToken units
    uint256 public immutable walletCap; // payToken units
    uint64 public immutable start;
    uint64 public immutable end;

    uint256 public raised;
    uint256 public claimedPaid; // payToken already turned into claimed LSTR
    bool public settled;
    mapping(address => uint256) public paid;
    mapping(address => bool) public done;

    event Bought(address indexed buyer, uint256 paid, uint256 totalPaid);
    event Claimed(address indexed buyer, uint256 lstrOut);
    event Refunded(address indexed buyer, uint256 amount);
    event Settled(uint256 raised, uint256 unsoldReturned);

    error NotOpen();
    error NotEnded();
    error OverWalletCap();
    error OverHardCap();
    error Failed();
    error Succeeded();
    error Nothing();
    error BadConfig();

    constructor(
        IERC20 lstr_,
        IERC20 payToken_,
        address treasury_,
        address owner_,
        uint256 price_,
        uint256 tokensForSale_,
        uint256 softCap_,
        uint256 walletCap_,
        uint64 start_,
        uint64 end_
    ) Ownable(owner_) {
        if (price_ == 0 || tokensForSale_ == 0 || end_ <= start_ || treasury_ == address(0)) revert BadConfig();
        if (softCap_ > hardCapFor(price_, tokensForSale_)) revert BadConfig();
        lstr = lstr_;
        payToken = payToken_;
        treasury = treasury_;
        price = price_;
        tokensForSale = tokensForSale_;
        softCap = softCap_;
        walletCap = walletCap_;
        start = start_;
        end = end_;
    }

    function hardCapFor(uint256 price_, uint256 tokens) public pure returns (uint256) {
        return (tokens * price_) / 1e18;
    }

    function hardCap() public view returns (uint256) {
        return hardCapFor(price, tokensForSale);
    }

    function succeeded() public view returns (bool) {
        return raised >= softCap;
    }

    function buy(uint256 amount) external nonReentrant {
        if (block.timestamp < start || block.timestamp >= end) revert NotOpen();
        if (amount == 0) revert Nothing();
        if (paid[msg.sender] + amount > walletCap) revert OverWalletCap();
        if (raised + amount > hardCap()) revert OverHardCap();
        payToken.safeTransferFrom(msg.sender, address(this), amount);
        paid[msg.sender] += amount;
        raised += amount;
        emit Bought(msg.sender, amount, paid[msg.sender]);
    }

    function lstrFor(uint256 payAmount) public view returns (uint256) {
        return (payAmount * 1e18) / price;
    }

    function claim() external nonReentrant {
        if (block.timestamp < end) revert NotEnded();
        if (!succeeded()) revert Failed();
        if (paid[msg.sender] == 0 || done[msg.sender]) revert Nothing();
        done[msg.sender] = true;
        claimedPaid += paid[msg.sender];
        uint256 out = lstrFor(paid[msg.sender]);
        lstr.safeTransfer(msg.sender, out);
        emit Claimed(msg.sender, out);
    }

    function refund() external nonReentrant {
        if (block.timestamp < end) revert NotEnded();
        if (succeeded()) revert Succeeded();
        uint256 amt = paid[msg.sender];
        if (amt == 0 || done[msg.sender]) revert Nothing();
        done[msg.sender] = true;
        payToken.safeTransfer(msg.sender, amt);
        emit Refunded(msg.sender, amt);
    }

    /// @notice After a successful sale: raise goes to the treasury, unsold LSTR goes back to the treasury.
    ///         After a failed sale: all LSTR goes back to the treasury (refunds stay claimable). Anyone can call.
    function settle() external nonReentrant {
        if (block.timestamp < end) revert NotEnded();
        if (settled) revert Nothing();
        settled = true;
        uint256 unsold;
        if (succeeded()) {
            payToken.safeTransfer(treasury, raised);
            uint256 owedOut = lstrFor(raised - claimedPaid); // still owed to buyers who haven't claimed
            uint256 bal = lstr.balanceOf(address(this));
            unsold = bal > owedOut ? bal - owedOut : 0;
        } else {
            unsold = lstr.balanceOf(address(this));
        }
        if (unsold > 0) lstr.safeTransfer(treasury, unsold);
        emit Settled(raised, unsold);
    }
}
