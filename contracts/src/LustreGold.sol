// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Lustre Gold (LGOLD)
/// @notice 1 LGOLD = 1 unit of the backing gold token (XAUt0 on Ink: 1 token = 1 troy ounce).
///         LGOLD only comes into existence when backing is deposited, and is always redeemable 1:1
///         (minus a capped fee). There is no owner mint. Redemptions can be paused for at most
///         72 hours, and a new pause can't start until 72 hours after the last one ended.
contract LustreGold is ERC20, ERC20Permit, Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable backing;
    uint8 private immutable _decimals;

    /// @notice Hard cap on mint and redeem fees: 0.50%.
    uint16 public constant MAX_FEE_BPS = 50;
    uint64 public constant MAX_PAUSE = 72 hours;

    uint16 public mintFeeBps;
    uint16 public redeemFeeBps;
    address public feeRecipient;
    address public guardian;

    /// @notice Minting can be paused indefinitely (it never puts holders' money at risk).
    bool public mintPaused;
    /// @notice Redemptions are paused until this time (0 = not paused).
    uint64 public redeemPausedUntil;

    event Minted(address indexed by, address indexed to, uint256 backingIn, uint256 lgoldOut, uint256 fee);
    event Redeemed(address indexed by, address indexed to, uint256 lgoldIn, uint256 backingOut, uint256 fee);
    event FeesSet(uint16 mintFeeBps, uint16 redeemFeeBps);
    event FeeRecipientSet(address recipient);
    event GuardianSet(address guardian);
    event MintPaused(bool paused);
    event RedeemPaused(uint64 until);
    event Skimmed(address to, uint256 amount);

    error FeeTooHigh();
    error ZeroAmount();
    error ZeroAddress();
    error MintIsPaused();
    error RedeemIsPaused();
    error NotGuardian();
    error PauseCooldown();
    error Undercollateralized();

    constructor(IERC20 backing_, address owner_, address feeRecipient_, address guardian_)
        ERC20("Lustre Gold", "LGOLD")
        ERC20Permit("Lustre Gold")
        Ownable(owner_)
    {
        if (address(backing_) == address(0) || feeRecipient_ == address(0)) revert ZeroAddress();
        backing = backing_;
        _decimals = IERC20Metadata(address(backing_)).decimals();
        feeRecipient = feeRecipient_;
        guardian = guardian_;
        mintFeeBps = 20;
        redeemFeeBps = 20;
        emit FeesSet(20, 20);
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    // ------------------------------------------------------------------ user actions

    /// @notice Deposit `amount` of backing and receive LGOLD (minus the mint fee).
    function mint(uint256 amount, address to) external nonReentrant returns (uint256 out) {
        if (mintPaused) revert MintIsPaused();
        if (amount == 0) revert ZeroAmount();
        if (to == address(0)) revert ZeroAddress();
        uint256 before = backing.balanceOf(address(this));
        backing.safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = backing.balanceOf(address(this)) - before; // safe against fee-on-transfer
        uint256 fee = (received * mintFeeBps) / 10_000;
        out = received - fee;
        _mint(to, out);
        if (fee > 0) _mint(feeRecipient, fee);
        emit Minted(msg.sender, to, received, out, fee);
        _checkBacked();
    }

    /// @notice Burn `amount` LGOLD and receive backing (minus the redeem fee, paid in LGOLD).
    function redeem(uint256 amount, address to) external nonReentrant returns (uint256 out) {
        if (block.timestamp < redeemPausedUntil) revert RedeemIsPaused();
        if (amount == 0) revert ZeroAmount();
        if (to == address(0)) revert ZeroAddress();
        uint256 fee = (amount * redeemFeeBps) / 10_000;
        out = amount - fee;
        if (fee > 0) _transfer(msg.sender, feeRecipient, fee);
        _burn(msg.sender, out);
        backing.safeTransfer(to, out);
        emit Redeemed(msg.sender, to, amount, out, fee);
        _checkBacked();
    }

    // ------------------------------------------------------------------ views

    /// @return held backing held by this contract
    /// @return supply LGOLD in circulation
    /// @return ratioBps held / supply in basis points (10_000 = 100.00%); 10_000 when supply is 0
    function reserves() public view returns (uint256 held, uint256 supply, uint256 ratioBps) {
        held = backing.balanceOf(address(this));
        supply = totalSupply();
        ratioBps = supply == 0 ? 10_000 : (held * 10_000) / supply;
    }

    function redeemPaused() external view returns (bool) {
        return block.timestamp < redeemPausedUntil;
    }

    // ------------------------------------------------------------------ admin (owner = timelock)

    function setFees(uint16 mintBps, uint16 redeemBps) external onlyOwner {
        if (mintBps > MAX_FEE_BPS || redeemBps > MAX_FEE_BPS) revert FeeTooHigh();
        mintFeeBps = mintBps;
        redeemFeeBps = redeemBps;
        emit FeesSet(mintBps, redeemBps);
    }

    function setFeeRecipient(address r) external onlyOwner {
        if (r == address(0)) revert ZeroAddress();
        feeRecipient = r;
        emit FeeRecipientSet(r);
    }

    function setGuardian(address g) external onlyOwner {
        guardian = g;
        emit GuardianSet(g);
    }

    /// @notice Backing sent here by mistake (above 100%) goes to the fee recipient. Never touches backing for LGOLD.
    function skim() external onlyOwner {
        (uint256 held, uint256 supply,) = reserves();
        uint256 extra = held > supply ? held - supply : 0;
        if (extra > 0) {
            backing.safeTransfer(feeRecipient, extra);
            emit Skimmed(feeRecipient, extra);
        }
    }

    // ------------------------------------------------------------------ guardian (pause only)

    modifier onlyGuardianOrOwner() {
        if (msg.sender != guardian && msg.sender != owner()) revert NotGuardian();
        _;
    }

    function setMintPaused(bool p) external onlyGuardianOrOwner {
        mintPaused = p;
        emit MintPaused(p);
    }

    /// @notice Pause redemptions for `duration` (max 72 h). Allowed again only 72 h after the previous pause ended.
    function pauseRedeem(uint64 duration) external onlyGuardianOrOwner {
        if (duration == 0 || duration > MAX_PAUSE) revert PauseCooldown();
        if (redeemPausedUntil != 0 && block.timestamp < uint256(redeemPausedUntil) + MAX_PAUSE) revert PauseCooldown();
        redeemPausedUntil = uint64(block.timestamp) + duration;
        emit RedeemPaused(redeemPausedUntil);
    }

    function unpauseRedeem() external onlyGuardianOrOwner {
        if (block.timestamp < redeemPausedUntil) redeemPausedUntil = uint64(block.timestamp);
        emit RedeemPaused(redeemPausedUntil);
    }

    function _checkBacked() private view {
        if (backing.balanceOf(address(this)) < totalSupply()) revert Undercollateralized();
    }
}
