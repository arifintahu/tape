// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TraderRegistry} from "./TraderRegistry.sol";
import {PaymentRouter} from "./PaymentRouter.sol";
import {DecisionPointer} from "./DecisionPointer.sol";

/// @title AccessGate
/// @notice The user-facing entry point for buying a single decision. One call:
///           1. Resolves the per-decision USDC price from TraderRegistry (tier-aware).
///           2. Pulls USDC from the buyer and 90/10-splits via PaymentRouter.
///           3. Verifies the decision hash exists in DecisionPointer.
///           4. Emits DecisionAccessed for the backend to honor with content.
contract AccessGate {
    TraderRegistry public immutable registry;
    PaymentRouter public immutable router;
    DecisionPointer public immutable pointer;

    address public owner;
    /// Buyers can be tagged into tiers off-chain (KYB-lite) by the protocol owner.
    mapping(address => TraderRegistry.BuyerTier) public buyerTier;
    /// Per-trader buyer blacklist.
    mapping(address => mapping(address => bool)) public blacklisted;

    event DecisionAccessed(
        address indexed buyer,
        address indexed trader,
        bytes32 indexed decisionId,
        bytes32 contentHash,
        uint256 priceUsdc,
        TraderRegistry.BuyerTier tier
    );
    event BuyerTierSet(address indexed buyer, TraderRegistry.BuyerTier tier);
    event Blacklisted(address indexed trader, address indexed buyer, bool flag);
    event OwnerTransferred(address indexed previous, address indexed next);

    error NotOwner();
    error TraderInactive();
    error BuyerBlacklisted();
    error NotPinned();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _registry, address _router, address _pointer, address _owner) {
        registry = TraderRegistry(_registry);
        router = PaymentRouter(_router);
        pointer = DecisionPointer(_pointer);
        owner = _owner;
        emit OwnerTransferred(address(0), _owner);
    }

    function setBuyerTier(address buyer, TraderRegistry.BuyerTier tier) external onlyOwner {
        buyerTier[buyer] = tier;
        emit BuyerTierSet(buyer, tier);
    }

    function setBlacklist(address trader, address buyer, bool flag) external {
        // Either the trader themselves or the protocol owner.
        if (msg.sender != trader && msg.sender != owner) revert NotOwner();
        blacklisted[trader][buyer] = flag;
        emit Blacklisted(trader, buyer, flag);
    }

    function transferOwnership(address next) external onlyOwner {
        emit OwnerTransferred(owner, next);
        owner = next;
    }

    /// @notice Buy one decision.
    /// @param trader     opted-in trader address
    /// @param decisionId stable id (e.g. keccak256(trader, ts, nonce)) — must already be pinned
    /// @return priceUsdc total USDC charged (6 decimals)
    function requestDecision(address trader, bytes32 decisionId) external returns (uint256 priceUsdc) {
        if (!registry.isActive(trader)) revert TraderInactive();
        if (blacklisted[trader][msg.sender]) revert BuyerBlacklisted();
        if (!pointer.isPinned(trader, decisionId)) revert NotPinned();

        TraderRegistry.BuyerTier tier = buyerTier[msg.sender]; // default Anonymous
        priceUsdc = registry.priceFor(trader, tier);

        // pull payment from buyer + split (return values intentionally unused
        // here — the PaymentRouter.Split event carries the canonical breakdown)
        router.split(msg.sender, trader, priceUsdc, decisionId);

        (bytes32 contentHash,,) = pointer.pins(trader, decisionId);
        emit DecisionAccessed(msg.sender, trader, decisionId, contentHash, priceUsdc, tier);
    }
}
