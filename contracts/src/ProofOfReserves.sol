// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

interface ILustreGold {
    function reserves() external view returns (uint256 held, uint256 supply, uint256 ratioBps);
    function backing() external view returns (address);
}

/// @title ProofOfReserves
/// @notice Hourly on-chain reserve snapshots (anyone can trigger one) plus the backing issuer's
///         latest attestation, so the history of LGOLD's backing lives on-chain.
contract ProofOfReserves is Ownable2Step {
    uint256 public constant MIN_INTERVAL = 1 hours;

    ILustreGold public immutable lgold;

    struct Snapshot {
        uint64 time;
        uint128 held;
        uint128 supply;
        uint32 ratioBps;
    }

    struct Attestation {
        uint64 date; // report date (unix)
        bytes32 fileHash; // keccak256 or sha256 of the PDF, as published
        string url;
        string auditor;
    }

    Snapshot public latest;
    uint256 public snapshotCount;
    Attestation public attestation;

    event ReserveSnapshot(uint256 indexed index, uint64 time, uint256 held, uint256 supply, uint256 ratioBps);
    event AttestationSet(uint64 date, bytes32 fileHash, string url, string auditor);

    error TooSoon();

    constructor(ILustreGold lgold_, address owner_) Ownable(owner_) {
        lgold = lgold_;
    }

    function snapshot() external {
        if (latest.time != 0 && block.timestamp < latest.time + MIN_INTERVAL) revert TooSoon();
        (uint256 held, uint256 supply, uint256 ratio) = lgold.reserves();
        latest = Snapshot(uint64(block.timestamp), uint128(held), uint128(supply), uint32(ratio));
        emit ReserveSnapshot(snapshotCount++, uint64(block.timestamp), held, supply, ratio);
    }

    /// @notice Live numbers (not a stored snapshot).
    function live() external view returns (uint256 held, uint256 supply, uint256 ratioBps, address backing) {
        (held, supply, ratioBps) = lgold.reserves();
        backing = lgold.backing();
    }

    function setAttestation(uint64 date, bytes32 fileHash, string calldata url, string calldata auditor)
        external
        onlyOwner
    {
        attestation = Attestation(date, fileHash, url, auditor);
        emit AttestationSet(date, fileHash, url, auditor);
    }

    function attestationInfo()
        external
        view
        returns (uint64 date, bytes32 fileHash, string memory url, string memory auditor)
    {
        Attestation memory a = attestation;
        return (a.date, a.fileHash, a.url, a.auditor);
    }
}
