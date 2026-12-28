// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @title LustreReferrals
/// @notice Public, permanent record of who referred whom, for Lustre Points.
///         Each address can set a referrer once. It can't refer itself, and two addresses can't refer each other.
///         No owner, no admin, no funds: the points script reads the `ReferrerSet` events.
contract LustreReferrals {
    mapping(address => address) public referrerOf;
    mapping(address => uint256) public inviteCount;

    event ReferrerSet(address indexed account, address indexed referrer);

    error AlreadySet();
    error BadReferrer();

    function setReferrer(address referrer) external {
        if (referrerOf[msg.sender] != address(0)) revert AlreadySet();
        if (referrer == address(0) || referrer == msg.sender || referrerOf[referrer] == msg.sender) revert BadReferrer();
        referrerOf[msg.sender] = referrer;
        unchecked {
            ++inviteCount[referrer];
        }
        emit ReferrerSet(msg.sender, referrer);
    }
}
