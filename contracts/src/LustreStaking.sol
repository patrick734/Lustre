// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {Nonces} from "@openzeppelin/contracts/utils/Nonces.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Staked LSTR (sLSTR)
/// @notice Stake LSTR to earn protocol fees (LGOLD, USDT0, ...) streamed over 7 days, and to vote.
///         sLSTR can't be transferred. Unstaking has a 7-day cooldown, during which the amount
///         earns nothing and has no votes.
contract LustreStaking is ERC20, ERC20Permit, ERC20Votes, Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant REWARD_PERIOD = 7 days;
    uint256 public constant COOLDOWN = 7 days;
    uint256 public constant MAX_REWARD_TOKENS = 6;
    uint256 private constant PRECISION = 1e36;

    IERC20 public immutable lstr;

    struct Reward {
        uint256 rate; // tokens per second, scaled by 1e18
        uint64 periodFinish;
        uint64 lastUpdate;
        uint256 perTokenStored; // scaled by PRECISION
    }

    struct Cooldown {
        uint128 amount;
        uint64 readyAt;
    }

    address[] public rewardTokens;
    mapping(address => Reward) public rewards;
    mapping(address => mapping(address => uint256)) public userPerTokenPaid; // token => user => value
    mapping(address => mapping(address => uint256)) public owed; // token => user => amount
    mapping(address => bool) public notifiers;
    mapping(address => Cooldown) public cooldowns;

    event Staked(address indexed user, uint256 amount);
    event CooldownStarted(address indexed user, uint256 amount, uint64 readyAt);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardAdded(address indexed token, uint256 amount, uint256 rate);
    event RewardPaid(address indexed user, address indexed token, uint256 amount);
    event NotifierSet(address notifier, bool allowed);
    event RewardTokenAdded(address token);

    error NonTransferable();
    error ZeroAmount();
    error NotNotifier();
    error UnknownToken();
    error TooManyTokens();
    error NotReady();

    constructor(IERC20 lstr_, address owner_)
        ERC20("Staked LSTR", "sLSTR")
        ERC20Permit("Staked LSTR")
        Ownable(owner_)
    {
        lstr = lstr_;
    }

    // ------------------------------------------------------------------ staking

    function stake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _updateAll(msg.sender);
        lstr.safeTransferFrom(msg.sender, address(this), amount);
        if (delegates(msg.sender) == address(0)) _delegate(msg.sender, msg.sender);
        _mint(msg.sender, amount);
        emit Staked(msg.sender, amount);
    }

    /// @notice Start the 7-day cooldown for `amount`. Adds to any amount already cooling down and restarts the clock.
    function startCooldown(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _updateAll(msg.sender);
        _burn(msg.sender, amount);
        Cooldown storage c = cooldowns[msg.sender];
        c.amount += uint128(amount);
        c.readyAt = uint64(block.timestamp + COOLDOWN);
        emit CooldownStarted(msg.sender, c.amount, c.readyAt);
    }

    function withdraw() external nonReentrant {
        Cooldown memory c = cooldowns[msg.sender];
        if (c.amount == 0) revert ZeroAmount();
        if (block.timestamp < c.readyAt) revert NotReady();
        delete cooldowns[msg.sender];
        lstr.safeTransfer(msg.sender, c.amount);
        emit Withdrawn(msg.sender, c.amount);
    }

    function claim() external nonReentrant {
        _updateAll(msg.sender);
        for (uint256 i; i < rewardTokens.length; ++i) {
            address t = rewardTokens[i];
            uint256 amt = owed[t][msg.sender];
            if (amt > 0) {
                owed[t][msg.sender] = 0;
                IERC20(t).safeTransfer(msg.sender, amt);
                emit RewardPaid(msg.sender, t, amt);
            }
        }
    }

    // ------------------------------------------------------------------ rewards

    function rewardTokenCount() external view returns (uint256) {
        return rewardTokens.length;
    }

    function lastTimeApplicable(address token) public view returns (uint256) {
        uint256 f = rewards[token].periodFinish;
        return block.timestamp < f ? block.timestamp : f;
    }

    function rewardPerToken(address token) public view returns (uint256) {
        Reward memory r = rewards[token];
        uint256 supply = totalSupply();
        if (supply == 0) return r.perTokenStored;
        uint256 end = lastTimeApplicable(token);
        if (end <= r.lastUpdate) return r.perTokenStored;
        return r.perTokenStored + ((end - r.lastUpdate) * r.rate * 1e18) / supply;
    }

    function earned(address token, address user) public view returns (uint256) {
        return owed[token][user]
            + (balanceOf(user) * (rewardPerToken(token) - userPerTokenPaid[token][user])) / PRECISION;
    }

    /// @notice Stream `amount` of `token` to stakers over the next 7 days (added to whatever is still streaming).
    function notifyReward(address token, uint256 amount) external nonReentrant {
        if (!notifiers[msg.sender] && msg.sender != owner()) revert NotNotifier();
        if (!_isRewardToken(token)) revert UnknownToken();
        if (amount == 0) revert ZeroAmount();
        _updateToken(token);
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        Reward storage r = rewards[token];
        uint256 total = amount * 1e18;
        if (block.timestamp < r.periodFinish) total += (r.periodFinish - block.timestamp) * r.rate;
        r.rate = total / REWARD_PERIOD;
        r.lastUpdate = uint64(block.timestamp);
        r.periodFinish = uint64(block.timestamp + REWARD_PERIOD);
        emit RewardAdded(token, amount, r.rate);
    }

    // ------------------------------------------------------------------ admin

    function addRewardToken(address token) external onlyOwner {
        if (_isRewardToken(token)) return;
        if (rewardTokens.length >= MAX_REWARD_TOKENS) revert TooManyTokens();
        if (token == address(lstr)) revert UnknownToken(); // keeps staked principal separate from rewards
        rewardTokens.push(token);
        rewards[token].lastUpdate = uint64(block.timestamp);
        emit RewardTokenAdded(token);
    }

    function setNotifier(address n, bool allowed) external onlyOwner {
        notifiers[n] = allowed;
        emit NotifierSet(n, allowed);
    }

    // ------------------------------------------------------------------ internals

    function _isRewardToken(address token) private view returns (bool) {
        for (uint256 i; i < rewardTokens.length; ++i) {
            if (rewardTokens[i] == token) return true;
        }
        return false;
    }

    function _updateToken(address token) private {
        Reward storage r = rewards[token];
        r.perTokenStored = rewardPerToken(token);
        r.lastUpdate = uint64(lastTimeApplicable(token));
    }

    function _updateAll(address user) private {
        for (uint256 i; i < rewardTokens.length; ++i) {
            address t = rewardTokens[i];
            _updateToken(t);
            if (user != address(0)) {
                owed[t][user] = earned(t, user);
                userPerTokenPaid[t][user] = rewards[t].perTokenStored;
            }
        }
    }

    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Votes) {
        if (from != address(0) && to != address(0)) revert NonTransferable();
        super._update(from, to, value);
    }

    function approve(address, uint256) public pure override returns (bool) {
        revert NonTransferable();
    }

    function clock() public view override returns (uint48) {
        return uint48(block.timestamp);
    }

    // solhint-disable-next-line func-name-mixedcase
    function CLOCK_MODE() public pure override returns (string memory) {
        return "mode=timestamp";
    }

    function nonces(address owner) public view override(ERC20Permit, Nonces) returns (uint256) {
        return super.nonces(owner);
    }
}
