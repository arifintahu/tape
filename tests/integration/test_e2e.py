"""End-to-end integration tests.

These run against real Postgres + real Anvil and exercise the full Tape
loop: deploy → trader opts in → seed decisions → pinner writes hashes on
chain → buyer pays → listener serves gated content.

Run with:
    pnpm test:integration

or directly:

    cd services/listener
    ./.venv/Scripts/python -m pytest ../../tests/integration -v
"""

from __future__ import annotations

import asyncio
import time
from datetime import datetime, timezone

import httpx
import pytest

from conftest import (
    ANVIL_ADDRS,
    ANVIL_KEYS,
    ANVIL_RPC,
    PG_DSN,
    buyer_account,
    deployer,
    send_tx,
    trader_account,
)


# ABIs minimal enough for this test — copied inline so the suite has no
# dependency on the listener's internal chain.py module.
USDC_ABI = [
    {"type": "function", "name": "approve", "stateMutability": "nonpayable",
     "inputs": [{"name": "spender", "type": "address"}, {"name": "amount", "type": "uint256"}],
     "outputs": [{"name": "", "type": "bool"}]},
    {"type": "function", "name": "mint", "stateMutability": "nonpayable",
     "inputs": [{"name": "to", "type": "address"}, {"name": "amount", "type": "uint256"}],
     "outputs": []},
    {"type": "function", "name": "balanceOf", "stateMutability": "view",
     "inputs": [{"name": "", "type": "address"}], "outputs": [{"name": "", "type": "uint256"}]},
]

REGISTRY_ABI = [
    {"type": "function", "name": "optIn", "stateMutability": "nonpayable",
     "inputs": [{"name": "defaultPriceUsdc", "type": "uint128"},
                {"name": "profileHash", "type": "bytes32"}], "outputs": []},
    {"type": "function", "name": "isActive", "stateMutability": "view",
     "inputs": [{"name": "trader", "type": "address"}],
     "outputs": [{"name": "", "type": "bool"}]},
    {"type": "function", "name": "priceFor", "stateMutability": "view",
     "inputs": [{"name": "trader", "type": "address"}, {"name": "tier", "type": "uint8"}],
     "outputs": [{"name": "", "type": "uint128"}]},
]

POINTER_ABI = [
    {"type": "function", "name": "isPinned", "stateMutability": "view",
     "inputs": [{"name": "trader", "type": "address"}, {"name": "decisionId", "type": "bytes32"}],
     "outputs": [{"name": "", "type": "bool"}]},
    {"type": "function", "name": "verify", "stateMutability": "view",
     "inputs": [{"name": "trader", "type": "address"}, {"name": "decisionId", "type": "bytes32"},
                {"name": "contentHash", "type": "bytes32"}],
     "outputs": [{"name": "", "type": "bool"}]},
]

GATE_ABI = [
    {"type": "function", "name": "requestDecision", "stateMutability": "nonpayable",
     "inputs": [{"name": "trader", "type": "address"}, {"name": "decisionId", "type": "bytes32"}],
     "outputs": [{"name": "priceUsdc", "type": "uint256"}]},
]


# ============================================================
# 1.  Smoke — anvil + postgres reachable, contracts deployed
# ============================================================


def test_anvil_chain_id_is_31337(web3_client):
    assert web3_client.eth.chain_id == 31337


def test_deploy_writes_addresses(deployments):
    for k in ("USDC", "TraderRegistry", "PaymentRouter", "DecisionPointer", "AccessGate"):
        assert deployments[k].startswith("0x")
        assert len(deployments[k]) == 42


def test_deployed_contracts_have_bytecode(web3_client, deployments):
    """Anvil restart wipes state — guard the test from confused-cache reuse."""
    for k in ("USDC", "TraderRegistry", "PaymentRouter", "DecisionPointer", "AccessGate"):
        addr = web3_client.to_checksum_address(deployments[k])
        code = web3_client.eth.get_code(addr)
        assert len(code) > 0, f"{k} at {addr} has no code on chain"


# ============================================================
# 2.  Trader can opt in via TraderRegistry
# ============================================================


def test_trader_can_opt_in(web3_client, deployments):
    trader = trader_account(web3_client)
    registry = web3_client.eth.contract(
        address=web3_client.to_checksum_address(deployments["TraderRegistry"]),
        abi=REGISTRY_ABI,
    )
    if registry.functions.isActive(trader.address).call():
        return  # already opted in from a prior test in the same anvil session

    profile_hash = b"\x00" * 32
    receipt = send_tx(
        web3_client,
        trader,
        registry.functions.optIn(1_200_000, profile_hash),  # $1.20 default
    )
    assert receipt.status == 1
    assert registry.functions.isActive(trader.address).call() is True
    assert registry.functions.priceFor(trader.address, 0).call() == 1_200_000


# ============================================================
# 3.  Listener boots in chain mode, /health is non-demo
# ============================================================


def test_listener_health_reflects_chain_mode(listener):
    r = httpx.get(f"{listener}/health", timeout=5)
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["demo_mode"] is False
    assert body["chain_id"] == 31337


# ============================================================
# 4.  Pinner writes a decision hash on chain (round-trip)
# ============================================================


@pytest.fixture(scope="session")
def seeded_decision(listener, web3_client, deployments) -> dict:
    """Insert one Decision row directly so the pinner has work to do.

    Session-scoped so the on-chain pin happens once and every downstream
    test (pinner verification, buyer flow, paywall negative) shares the
    same `(trader, decision_id)` — keeps the integration suite under
    a few minutes even on a 2s anvil block time.
    """
    trader = trader_account(web3_client)

    async def _seed() -> dict:
        # Late import: the listener subprocess has its own engine — this
        # one is a separate connection from the test process.
        from sqlalchemy.ext.asyncio import create_async_engine
        from sqlalchemy import text

        # Make sure the trader exists in `traders` so the FK on `decisions` holds.
        engine = create_async_engine(PG_DSN)
        async with engine.begin() as conn:
            await conn.execute(text(
                "INSERT INTO traders (address, handle, style, focus, verified, "
                "price_per_decision_usdc, accent_color) "
                "VALUES (:a, 'integration', 'test', 'BTC', true, 1.20, '#7A4A2A') "
                "ON CONFLICT (address) DO NOTHING"
            ), {"a": trader.address.lower()})

        from tape_listener.schema import Decision as DSchema
        from tape_listener.schema import Side

        # Unique per-session decision_id so anvil's persistent state from a
        # prior test run doesn't collide ("AlreadyPinned" on chain). The
        # pinner is also defensive about this in production via
        # `pin_decision_idempotent`; this just keeps the test deterministic.
        import uuid

        d = DSchema(
            decision_id=f"integration-{uuid.uuid4().hex[:12]}",
            trader_addr=trader.address.lower(),
            occurred_at=datetime.now(timezone.utc),
            symbol="BTC-PERP",
            side=Side.LONG,
            size_usd=240_000.0,
            leverage=5.0,
            entry_px=67_482.5,
        )
        async with engine.begin() as conn:
            await conn.execute(text(
                "INSERT INTO decisions (decision_id, trader_addr, occurred_at, "
                "symbol, side, size_usd, leverage, entry_px, content_json, content_hash) "
                "VALUES (:id, :t, :ts, :sym, :side, :size, :lev, :px, :json, :hash)"
            ), {
                "id": d.hex_id(),
                "t": d.trader_addr,
                "ts": d.occurred_at,
                "sym": d.symbol,
                "side": d.side.value,
                "size": d.size_usd,
                "lev": d.leverage,
                "px": d.entry_px,
                "json": d.to_canonical_json().decode(),
                "hash": d.hex_hash(),
            })
        await engine.dispose()
        return {
            "decision_id_hex": d.hex_id(),
            "content_hash_hex": d.hex_hash(),
            "trader": trader.address.lower(),
        }

    return asyncio.run(_seed())


def _wait_pinned(web3_client, deployments, seeded_decision, timeout_s: float = 30) -> None:
    pointer = web3_client.eth.contract(
        address=web3_client.to_checksum_address(deployments["DecisionPointer"]),
        abi=POINTER_ABI,
    )
    trader_cs = web3_client.to_checksum_address(seeded_decision["trader"])
    decision_id = bytes.fromhex(seeded_decision["decision_id_hex"].removeprefix("0x"))
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        if pointer.functions.isPinned(trader_cs, decision_id).call():
            return
        time.sleep(0.5)
    pytest.fail(f"pinner did not pin the seeded decision within {timeout_s:.0f}s")


def test_pinner_writes_hash_on_chain(web3_client, deployments, seeded_decision):
    """The pinner background task should pick up the seeded row within ~3s
    (debounce 0.75s + a little slack) and write its hash to DecisionPointer.
    """
    _wait_pinned(web3_client, deployments, seeded_decision)
    pointer = web3_client.eth.contract(
        address=web3_client.to_checksum_address(deployments["DecisionPointer"]),
        abi=POINTER_ABI,
    )
    trader_cs = web3_client.to_checksum_address(seeded_decision["trader"])
    decision_id = bytes.fromhex(seeded_decision["decision_id_hex"].removeprefix("0x"))
    content_hash = bytes.fromhex(seeded_decision["content_hash_hex"].removeprefix("0x"))
    # The pinned hash must equal the canonical hash of the stored JSON.
    assert pointer.functions.verify(trader_cs, decision_id, content_hash).call()


# ============================================================
# 5.  Buyer pays via AccessGate, listener serves the content
# ============================================================


def test_full_buyer_flow(web3_client, deployments, listener, seeded_decision):
    """The headline integration test:

      buyer.usdc.approve(router) -> AccessGate.requestDecision
      -> Split + DecisionAccessed events on chain
      -> listener tails events -> writes access_logs row
      -> buyer GET /decisions/{trader}/{id}?buyer=... returns 200 with the content
    """
    # AccessGate's first guard is `pointer.isPinned(...)` — wait for it before
    # attempting the on-chain buy or the tx will revert with NotPinned.
    _wait_pinned(web3_client, deployments, seeded_decision)

    buyer = buyer_account(web3_client)
    deployer_acct = deployer(web3_client)

    usdc = web3_client.eth.contract(
        address=web3_client.to_checksum_address(deployments["USDC"]),
        abi=USDC_ABI,
    )
    gate = web3_client.eth.contract(
        address=web3_client.to_checksum_address(deployments["AccessGate"]),
        abi=GATE_ABI,
    )
    router_addr = web3_client.to_checksum_address(deployments["PaymentRouter"])

    # 1. Mint USDC to the buyer (MockUSDC.mint is open).
    if usdc.functions.balanceOf(buyer.address).call() < 100_000_000:
        send_tx(web3_client, deployer_acct, usdc.functions.mint(buyer.address, 100_000_000))

    # 2. Approve PaymentRouter for an allowance bigger than one query.
    send_tx(web3_client, buyer, usdc.functions.approve(router_addr, 50_000_000))

    # 3. Buyer calls AccessGate.requestDecision.
    decision_id = bytes.fromhex(seeded_decision["decision_id_hex"].removeprefix("0x"))
    receipt = send_tx(
        web3_client,
        buyer,
        gate.functions.requestDecision(
            web3_client.to_checksum_address(seeded_decision["trader"]),
            decision_id,
        ),
        gas=400_000,
    )
    assert receipt.status == 1, "AccessGate.requestDecision reverted"

    # 4. Wait for the listener's chain event tail to record the access log.
    # The listener's pinner + chain-event tail share an event loop; under
    # load on Windows the per-request read can occasionally exceed 5s, so we
    # widen the per-call timeout and lengthen the poll deadline a bit.
    deadline = time.time() + 30
    body: dict | None = None
    last_status = "no response"
    while time.time() < deadline:
        try:
            r = httpx.get(
                f"{listener}/decisions/{seeded_decision['trader']}/{seeded_decision['decision_id_hex']}",
                params={"buyer": buyer.address.lower()},
                timeout=15,
            )
            last_status = f"{r.status_code}: {r.text[:200]}"
            if r.status_code == 200:
                body = r.json()
                break
        except httpx.TimeoutException as e:
            last_status = f"timeout ({e!r})"
        time.sleep(1.0)
    else:
        pytest.fail(f"listener did not serve the paid decision within 30s — last: {last_status}")

    # 5. The served content must round-trip the stored values.
    assert body is not None
    assert body["decision_id"] == seeded_decision["decision_id_hex"]
    assert body["symbol"] == "BTC-PERP"
    assert body["side"] == "LONG"
    assert body["size_usd"] == 240_000.0
    assert body["entry_px"] == 67_482.5  # full view, not preview
    assert body["hash"] == seeded_decision["content_hash_hex"]


def test_unauthorized_buyer_still_blocked(listener, seeded_decision):
    """Sanity: a different buyer who hasn't paid still gets 402."""
    r = httpx.get(
        f"{listener}/decisions/{seeded_decision['trader']}/{seeded_decision['decision_id_hex']}",
        params={"buyer": "0x000000000000000000000000000000000000dEaD"},
        timeout=15,  # listener may be mid-pin; allow generous read time
    )
    assert r.status_code == 402
