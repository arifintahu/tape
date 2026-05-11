// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {TraderRegistry} from "../src/TraderRegistry.sol";
import {PaymentRouter} from "../src/PaymentRouter.sol";
import {DecisionPointer} from "../src/DecisionPointer.sol";
import {AccessGate} from "../src/AccessGate.sol";

contract TapeTest is Test {
    MockUSDC usdc;
    TraderRegistry registry;
    PaymentRouter router;
    DecisionPointer pointer;
    AccessGate gate;

    address owner = address(0xA11CE);
    address treasury = address(0x7EA);
    address trader = address(0x7AAA);
    address buyer = address(0xB0B);
    address pinner = address(0xB12); // backend signer

    uint128 constant DEFAULT_PRICE = 1_200_000; // 1.20 USDC (6 decimals)
    bytes32 constant PROFILE_HASH = keccak256("chameleon.eth profile");

    function setUp() public {
        vm.startPrank(owner);
        usdc = new MockUSDC();
        registry = new TraderRegistry(owner);
        router = new PaymentRouter(address(usdc), owner, treasury);
        pointer = new DecisionPointer(owner);
        gate = new AccessGate(address(registry), address(router), address(pointer), owner);
        router.setAccessGate(address(gate));
        pointer.setPinner(pinner, true);
        vm.stopPrank();

        vm.prank(trader);
        registry.optIn(DEFAULT_PRICE, PROFILE_HASH);

        usdc.mint(buyer, 1_000_000_000); // 1,000 USDC
        vm.prank(buyer);
        usdc.approve(address(router), type(uint256).max);
    }

    /* ---------------- TraderRegistry ---------------- */

    function test_optIn_storesProfileAndPrice() public {
        (bool active, bool verified, uint64 ts, uint128 price, bytes32 hash_) = registry.traders(trader);
        assertTrue(active);
        assertFalse(verified);
        assertGt(ts, 0);
        assertEq(price, DEFAULT_PRICE);
        assertEq(hash_, PROFILE_HASH);
        assertEq(registry.traderCount(), 1);
        assertEq(registry.traderAt(0), trader);
    }

    function test_optIn_revertsOnSecondCall() public {
        vm.prank(trader);
        vm.expectRevert(TraderRegistry.AlreadyOptedIn.selector);
        registry.optIn(DEFAULT_PRICE, PROFILE_HASH);
    }

    function test_setTierPrice_overridesDefault() public {
        vm.prank(trader);
        registry.setTierPrice(TraderRegistry.BuyerTier.VerifiedLab, 850_000); // $0.85
        assertEq(registry.priceFor(trader, TraderRegistry.BuyerTier.VerifiedLab), 850_000);
        assertEq(registry.priceFor(trader, TraderRegistry.BuyerTier.Anonymous), DEFAULT_PRICE);
    }

    function test_pause_disablesAccess() public {
        vm.prank(trader);
        registry.pause(true);
        assertFalse(registry.isActive(trader));
    }

    /* ---------------- DecisionPointer ---------------- */

    function test_pin_andVerify() public {
        bytes32 id = keccak256("d1");
        bytes32 contentHash = keccak256(bytes('{"symbol":"BTC-PERP","side":"LONG"}'));
        vm.prank(pinner);
        pointer.pin(trader, id, contentHash, uint64(block.timestamp));
        assertTrue(pointer.isPinned(trader, id));
        assertTrue(pointer.verify(trader, id, contentHash));
        assertEq(pointer.pinCount(trader), 1);
    }

    function test_pin_unauthorizedReverts() public {
        vm.prank(buyer);
        vm.expectRevert(DecisionPointer.NotPinner.selector);
        pointer.pin(trader, keccak256("d2"), keccak256("h"), uint64(block.timestamp));
    }

    function test_pin_doublePinReverts() public {
        bytes32 id = keccak256("d3");
        vm.startPrank(pinner);
        pointer.pin(trader, id, keccak256("h1"), uint64(block.timestamp));
        vm.expectRevert(DecisionPointer.AlreadyPinned.selector);
        pointer.pin(trader, id, keccak256("h2"), uint64(block.timestamp));
        vm.stopPrank();
    }

    function test_pinBatch_skipsAlreadyPinned() public {
        bytes32[] memory ids = new bytes32[](3);
        bytes32[] memory hashes = new bytes32[](3);
        uint64[] memory ts_ = new uint64[](3);
        for (uint256 i; i < 3; i++) {
            ids[i] = keccak256(abi.encode("batch", i));
            hashes[i] = keccak256(abi.encode("c", i));
            ts_[i] = uint64(block.timestamp + i);
        }
        vm.startPrank(pinner);
        pointer.pin(trader, ids[1], keccak256("first"), uint64(block.timestamp));
        pointer.pinBatch(trader, ids, hashes, ts_);
        vm.stopPrank();
        // Idx 0 + 2 newly pinned, idx 1 untouched
        assertTrue(pointer.verify(trader, ids[0], hashes[0]));
        assertTrue(pointer.verify(trader, ids[1], keccak256("first"))); // unchanged
        assertTrue(pointer.verify(trader, ids[2], hashes[2]));
        assertEq(pointer.pinCount(trader), 3);
    }

    /* ---------------- PaymentRouter ---------------- */

    function test_split_only_callableByGate() public {
        vm.expectRevert(PaymentRouter.NotAccessGate.selector);
        router.split(buyer, trader, 1_000_000, bytes32(0));
    }

    /* ---------------- end-to-end via AccessGate ---------------- */

    function _pin(bytes32 id) internal returns (bytes32 contentHash) {
        contentHash = keccak256(abi.encode(id, "content"));
        vm.prank(pinner);
        pointer.pin(trader, id, contentHash, uint64(block.timestamp));
    }

    function test_e2e_buyerPays_split90_10() public {
        bytes32 id = keccak256("decision-1");
        _pin(id);

        uint256 buyerBefore = usdc.balanceOf(buyer);
        uint256 traderBefore = usdc.balanceOf(trader);
        uint256 treasuryBefore = usdc.balanceOf(treasury);

        vm.prank(buyer);
        uint256 paid = gate.requestDecision(trader, id);

        assertEq(paid, DEFAULT_PRICE);
        assertEq(usdc.balanceOf(buyer), buyerBefore - DEFAULT_PRICE);
        // 90% to trader, 10% to treasury
        uint256 expectedTrader = (uint256(DEFAULT_PRICE) * 9000) / 10000;
        uint256 expectedProto = uint256(DEFAULT_PRICE) - expectedTrader;
        assertEq(usdc.balanceOf(trader) - traderBefore, expectedTrader);
        assertEq(usdc.balanceOf(treasury) - treasuryBefore, expectedProto);
        // Sanity: shares reconcile to total — no dust stranded.
        assertEq(expectedTrader + expectedProto, DEFAULT_PRICE);
        assertEq(router.traderEarned(trader), expectedTrader);
        assertEq(router.protocolEarned(), expectedProto);
    }

    function test_e2e_tierOverride_appliesAtPurchase() public {
        bytes32 id = keccak256("decision-tier");
        _pin(id);
        // Mark buyer as verified lab + give trader a discounted lab tier.
        vm.prank(owner);
        gate.setBuyerTier(buyer, TraderRegistry.BuyerTier.VerifiedLab);
        vm.prank(trader);
        registry.setTierPrice(TraderRegistry.BuyerTier.VerifiedLab, 500_000); // $0.50

        vm.prank(buyer);
        uint256 paid = gate.requestDecision(trader, id);
        assertEq(paid, 500_000);
    }

    function test_e2e_blacklistedBuyerReverts() public {
        bytes32 id = keccak256("decision-bl");
        _pin(id);
        vm.prank(trader);
        gate.setBlacklist(trader, buyer, true);
        vm.prank(buyer);
        vm.expectRevert(AccessGate.BuyerBlacklisted.selector);
        gate.requestDecision(trader, id);
    }

    function test_e2e_unpinnedDecisionReverts() public {
        vm.prank(buyer);
        vm.expectRevert(AccessGate.NotPinned.selector);
        gate.requestDecision(trader, keccak256("missing"));
    }

    function test_e2e_pausedTraderReverts() public {
        bytes32 id = keccak256("decision-paused");
        _pin(id);
        vm.prank(trader);
        registry.pause(true);
        vm.prank(buyer);
        vm.expectRevert(AccessGate.TraderInactive.selector);
        gate.requestDecision(trader, id);
    }

    /// 90/10 stays exact across a wide range of prices (no dust strand).
    function testFuzz_split_reconciles(uint64 price) public {
        vm.assume(price > 0 && price < 1_000_000_000); // < 1k USDC
        bytes32 id = keccak256(abi.encode("fuzz", price));
        _pin(id);
        vm.prank(trader);
        registry.updateProfile(price, PROFILE_HASH);

        usdc.mint(buyer, price);
        uint256 traderBefore = usdc.balanceOf(trader);
        uint256 treasuryBefore = usdc.balanceOf(treasury);

        vm.prank(buyer);
        gate.requestDecision(trader, id);

        uint256 dt = usdc.balanceOf(trader) - traderBefore;
        uint256 dp = usdc.balanceOf(treasury) - treasuryBefore;
        assertEq(dt + dp, uint256(price));
        // trader gets at most 90% (floor); within 1 unit of exact.
        assertLe(dt, (uint256(price) * 9000) / 10000);
        assertGe(dt + 1, (uint256(price) * 9000) / 10000);
    }
}
