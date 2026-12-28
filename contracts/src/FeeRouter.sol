// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IStakingRewards {
    function notifyReward(address token, uint256 amount) external;
    function totalSupply() external view returns (uint256);
    function rewards(address token) external view returns (uint256, uint64, uint64, uint256);
    function rewardTokenCount() external view returns (uint256);
    function rewardTokens(uint256 i) external view returns (address);
}

interface IReportingVault {
    function asset() external view returns (address);
    function report() external;
}

/// @title FeeRouter
/// @notice Receives protocol fees and splits them. Default split from the launch plan:
///         50% sLSTR stakers, 30% treasury, 20% insurance fund, 0% stLGOLD (governance can change it).
///         Anyone can call `distribute`. Staking can be unset (address(0)) until $LSTR exists: the
///         stakers' share then goes to the treasury.
contract FeeRouter is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IStakingRewards public staking;
    IReportingVault public vault; // stLGOLD
    address public treasury;
    address public insurance;

    uint16 public stakingBps = 5000;
    uint16 public vaultBps = 0;
    uint16 public treasuryBps = 3000;
    uint16 public insuranceBps = 2000;

    event Distributed(address indexed token, uint256 toStaking, uint256 toVault, uint256 toTreasury, uint256 toInsurance);
    event SplitSet(uint16 stakingBps, uint16 vaultBps, uint16 treasuryBps, uint16 insuranceBps);
    event RecipientsSet(address staking, address vault, address treasury, address insurance);

    error BadSplit();
    error ZeroAddress();

    constructor(address owner_, IStakingRewards staking_, IReportingVault vault_, address treasury_, address insurance_)
        Ownable(owner_)
    {
        _setRecipients(staking_, vault_, treasury_, insurance_);
    }

    function distribute(address token) external nonReentrant {
        uint256 bal = IERC20(token).balanceOf(address(this));
        if (bal == 0) return;

        uint256 toStaking = (bal * stakingBps) / 10_000;
        uint256 toVault = (bal * vaultBps) / 10_000;
        uint256 toInsurance = (bal * insuranceBps) / 10_000;

        // Stakers' share only goes to staking if there are stakers and the token is a reward token; else treasury.
        if (toStaking > 0 && !(_stakingAccepts(token))) toStaking = 0;
        // Vault share only applies to the vault's own asset (LGOLD).
        if (toVault > 0 && token != vault.asset()) toVault = 0;
        uint256 toTreasury = bal - toStaking - toVault - toInsurance;

        if (toStaking > 0) {
            IERC20(token).forceApprove(address(staking), toStaking);
            staking.notifyReward(token, toStaking);
        }
        if (toVault > 0) {
            IERC20(token).safeTransfer(address(vault), toVault);
            vault.report();
        }
        if (toInsurance > 0) IERC20(token).safeTransfer(insurance, toInsurance);
        if (toTreasury > 0) IERC20(token).safeTransfer(treasury, toTreasury);
        emit Distributed(token, toStaking, toVault, toTreasury, toInsurance);
    }

    function setSplit(uint16 stakingBps_, uint16 vaultBps_, uint16 treasuryBps_, uint16 insuranceBps_)
        external
        onlyOwner
    {
        if (uint256(stakingBps_) + vaultBps_ + treasuryBps_ + insuranceBps_ != 10_000) revert BadSplit();
        stakingBps = stakingBps_;
        vaultBps = vaultBps_;
        treasuryBps = treasuryBps_;
        insuranceBps = insuranceBps_;
        emit SplitSet(stakingBps_, vaultBps_, treasuryBps_, insuranceBps_);
    }

    function setRecipients(IStakingRewards staking_, IReportingVault vault_, address treasury_, address insurance_)
        external
        onlyOwner
    {
        _setRecipients(staking_, vault_, treasury_, insurance_);
    }

    function _setRecipients(IStakingRewards s, IReportingVault v, address t, address i) private {
        if (address(v) == address(0) || t == address(0) || i == address(0)) {
            revert ZeroAddress();
        }
        staking = s;
        vault = v;
        treasury = t;
        insurance = i;
        emit RecipientsSet(address(s), address(v), t, i);
    }

    function _stakingAccepts(address token) private view returns (bool) {
        if (address(staking) == address(0) || staking.totalSupply() == 0) return false;
        uint256 n = staking.rewardTokenCount();
        for (uint256 k; k < n; ++k) {
            if (staking.rewardTokens(k) == token) return true;
        }
        return false;
    }
}
