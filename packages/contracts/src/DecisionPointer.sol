// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title DecisionPointer
/// @notice On-chain hash anchor for off-chain decision content. The backend
///         hash-pinner writes one record per captured trader decision; readers
///         (and AccessGate) verify a served decision matches its pinned hash.
contract DecisionPointer {
    struct Pin {
        bytes32 contentHash;
        uint64 pinnedAt;
        uint64 occurredAt;
    }

    address public owner;
    /// addresses authorized to pin (the backend signer)
    mapping(address => bool) public pinner;
    /// trader => decisionId (any unique key, e.g. keccak256(trader, ts, nonce)) => Pin
    mapping(address => mapping(bytes32 => Pin)) public pins;
    /// Per-trader count of pinned decisions (for dashboards).
    mapping(address => uint256) public pinCount;

    event DecisionPinned(
        address indexed trader,
        bytes32 indexed decisionId,
        bytes32 contentHash,
        uint64 occurredAt
    );
    event PinnerSet(address indexed pinner, bool enabled);
    event OwnerTransferred(address indexed previous, address indexed next);

    error NotOwner();
    error NotPinner();
    error AlreadyPinned();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyPinner() {
        if (!pinner[msg.sender]) revert NotPinner();
        _;
    }

    constructor(address _owner) {
        owner = _owner;
        emit OwnerTransferred(address(0), _owner);
    }

    function setPinner(address p, bool enabled) external onlyOwner {
        pinner[p] = enabled;
        emit PinnerSet(p, enabled);
    }

    function transferOwnership(address next) external onlyOwner {
        emit OwnerTransferred(owner, next);
        owner = next;
    }

    function pin(address trader, bytes32 decisionId, bytes32 contentHash, uint64 occurredAt)
        external
        onlyPinner
    {
        Pin storage existing = pins[trader][decisionId];
        if (existing.pinnedAt != 0) revert AlreadyPinned();
        pins[trader][decisionId] =
            Pin({contentHash: contentHash, pinnedAt: uint64(block.timestamp), occurredAt: occurredAt});
        unchecked {
            ++pinCount[trader];
        }
        emit DecisionPinned(trader, decisionId, contentHash, occurredAt);
    }

    /// Batch variant for high-throughput ingestion.
    function pinBatch(
        address trader,
        bytes32[] calldata decisionIds,
        bytes32[] calldata contentHashes,
        uint64[] calldata occurredAts
    ) external onlyPinner {
        uint256 n = decisionIds.length;
        require(contentHashes.length == n && occurredAts.length == n, "len");
        for (uint256 i; i < n;) {
            Pin storage existing = pins[trader][decisionIds[i]];
            if (existing.pinnedAt == 0) {
                pins[trader][decisionIds[i]] = Pin({
                    contentHash: contentHashes[i],
                    pinnedAt: uint64(block.timestamp),
                    occurredAt: occurredAts[i]
                });
                emit DecisionPinned(trader, decisionIds[i], contentHashes[i], occurredAts[i]);
                unchecked {
                    ++pinCount[trader];
                }
            }
            unchecked {
                ++i;
            }
        }
    }

    function isPinned(address trader, bytes32 decisionId) external view returns (bool) {
        return pins[trader][decisionId].pinnedAt != 0;
    }

    function verify(address trader, bytes32 decisionId, bytes32 contentHash)
        external
        view
        returns (bool)
    {
        return pins[trader][decisionId].contentHash == contentHash;
    }
}
