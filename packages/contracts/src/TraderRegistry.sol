// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title TraderRegistry
/// @notice Opt-in registry for traders selling decisions on Tape.
///         Stores per-trader profile, default per-decision price (in USDC, 6 decimals),
///         and tier-specific overrides. Traders own their entry; protocol owner can
///         whitelist (verify) or pause traders.
contract TraderRegistry {
    enum BuyerTier {
        Anonymous,
        OssResearch,
        VerifiedLab,
        VerifiedFund
    }

    struct Trader {
        bool active;
        bool verified;
        uint64 optedInAt;
        uint128 defaultPriceUsdc; // 6-decimals
        bytes32 profileHash; // pointer to off-chain profile (IPFS / db)
    }

    address public owner;
    mapping(address => Trader) public traders;
    // trader => tier => price override (0 means "use default")
    mapping(address => mapping(BuyerTier => uint128)) public tierPrice;
    // index for enumeration
    address[] private _traderList;
    mapping(address => uint256) private _traderIndex; // 1-based; 0 == not present

    event TraderOptedIn(address indexed trader, uint128 defaultPriceUsdc, bytes32 profileHash);
    event TraderUpdated(address indexed trader, uint128 defaultPriceUsdc, bytes32 profileHash);
    event TraderPaused(address indexed trader, bool paused);
    event TraderVerified(address indexed trader, bool verified);
    event TierPriceSet(address indexed trader, BuyerTier indexed tier, uint128 priceUsdc);
    event OwnerTransferred(address indexed previous, address indexed next);

    error NotOwner();
    error AlreadyOptedIn();
    error NotOptedIn();
    error ZeroPrice();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _owner) {
        owner = _owner;
        emit OwnerTransferred(address(0), _owner);
    }

    /* ---------- trader-side ---------- */

    function optIn(uint128 defaultPriceUsdc, bytes32 profileHash) external {
        if (defaultPriceUsdc == 0) revert ZeroPrice();
        Trader storage t = traders[msg.sender];
        if (t.optedInAt != 0) revert AlreadyOptedIn();
        t.active = true;
        t.optedInAt = uint64(block.timestamp);
        t.defaultPriceUsdc = defaultPriceUsdc;
        t.profileHash = profileHash;
        _traderList.push(msg.sender);
        _traderIndex[msg.sender] = _traderList.length;
        emit TraderOptedIn(msg.sender, defaultPriceUsdc, profileHash);
    }

    function updateProfile(uint128 defaultPriceUsdc, bytes32 profileHash) external {
        Trader storage t = traders[msg.sender];
        if (t.optedInAt == 0) revert NotOptedIn();
        if (defaultPriceUsdc == 0) revert ZeroPrice();
        t.defaultPriceUsdc = defaultPriceUsdc;
        t.profileHash = profileHash;
        emit TraderUpdated(msg.sender, defaultPriceUsdc, profileHash);
    }

    function setTierPrice(BuyerTier tier, uint128 priceUsdc) external {
        Trader storage t = traders[msg.sender];
        if (t.optedInAt == 0) revert NotOptedIn();
        tierPrice[msg.sender][tier] = priceUsdc;
        emit TierPriceSet(msg.sender, tier, priceUsdc);
    }

    function pause(bool paused) external {
        Trader storage t = traders[msg.sender];
        if (t.optedInAt == 0) revert NotOptedIn();
        t.active = !paused;
        emit TraderPaused(msg.sender, paused);
    }

    /* ---------- owner-side ---------- */

    function setVerified(address trader, bool verified) external onlyOwner {
        Trader storage t = traders[trader];
        if (t.optedInAt == 0) revert NotOptedIn();
        t.verified = verified;
        emit TraderVerified(trader, verified);
    }

    function transferOwnership(address next) external onlyOwner {
        emit OwnerTransferred(owner, next);
        owner = next;
    }

    /* ---------- views ---------- */

    function priceFor(address trader, BuyerTier tier) public view returns (uint128) {
        uint128 override_ = tierPrice[trader][tier];
        if (override_ != 0) return override_;
        return traders[trader].defaultPriceUsdc;
    }

    function isActive(address trader) public view returns (bool) {
        return traders[trader].active;
    }

    function traderCount() external view returns (uint256) {
        return _traderList.length;
    }

    function traderAt(uint256 i) external view returns (address) {
        return _traderList[i];
    }
}
