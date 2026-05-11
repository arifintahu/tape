// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title PaymentRouter
/// @notice Splits USDC payments per query 90/10 between the trader and the protocol
///         treasury. Buyers pre-approve this router for USDC; AccessGate is the
///         only address authorized to invoke split() (so payment + decision delivery
///         are atomic).
contract PaymentRouter {
    using SafeERC20 for IERC20;

    /// 9000 = 90.00% to trader, 1000 = 10.00% to protocol. Sum must be 10_000.
    uint16 public constant TRADER_BPS = 9000;
    uint16 public constant PROTOCOL_BPS = 1000;
    uint16 public constant TOTAL_BPS = 10000;

    IERC20 public immutable usdc;
    address public owner;
    address public treasury;
    address public accessGate;

    /// trader => total earned in USDC (6 decimals). Accumulator for dashboard.
    mapping(address => uint256) public traderEarned;
    uint256 public protocolEarned;

    event Split(
        address indexed buyer,
        address indexed trader,
        uint256 totalUsdc,
        uint256 traderShare,
        uint256 protocolShare,
        bytes32 indexed decisionHash
    );
    event AccessGateSet(address indexed previous, address indexed next);
    event TreasurySet(address indexed previous, address indexed next);
    event OwnerTransferred(address indexed previous, address indexed next);

    error NotOwner();
    error NotAccessGate();
    error ZeroAmount();
    error TreasuryUnset();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address _usdc, address _owner, address _treasury) {
        usdc = IERC20(_usdc);
        owner = _owner;
        treasury = _treasury;
        emit OwnerTransferred(address(0), _owner);
        emit TreasurySet(address(0), _treasury);
    }

    function setAccessGate(address gate) external onlyOwner {
        emit AccessGateSet(accessGate, gate);
        accessGate = gate;
    }

    function setTreasury(address t) external onlyOwner {
        emit TreasurySet(treasury, t);
        treasury = t;
    }

    function transferOwnership(address next) external onlyOwner {
        emit OwnerTransferred(owner, next);
        owner = next;
    }

    /// @notice Pull `amount` USDC from `buyer` and route 90/10 to trader/treasury.
    /// @dev Only callable by AccessGate so we know a real query is happening.
    function split(address buyer, address trader, uint256 amount, bytes32 decisionHash)
        external
        returns (uint256 traderShare, uint256 protocolShare)
    {
        if (msg.sender != accessGate) revert NotAccessGate();
        if (amount == 0) revert ZeroAmount();
        if (treasury == address(0)) revert TreasuryUnset();

        // Integer-safe split: trader gets the floor, protocol gets the remainder
        // so dust never strands and totals reconcile exactly.
        traderShare = (amount * TRADER_BPS) / TOTAL_BPS;
        protocolShare = amount - traderShare;

        usdc.safeTransferFrom(buyer, trader, traderShare);
        usdc.safeTransferFrom(buyer, treasury, protocolShare);

        traderEarned[trader] += traderShare;
        protocolEarned += protocolShare;

        emit Split(buyer, trader, amount, traderShare, protocolShare, decisionHash);
    }
}
