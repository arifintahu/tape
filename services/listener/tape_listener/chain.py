"""Web3 client + minimal contract bindings for the listener.

We deliberately don't pull a generated typings package — three small ABIs cover
everything the listener does, and keeping them inline makes the failure modes
easy to read.
"""

from __future__ import annotations

import json
from typing import Any

import structlog
from web3 import AsyncWeb3, AsyncHTTPProvider
from eth_account import Account

from .config import settings

log = structlog.get_logger("tape.chain")


DECISION_POINTER_ABI = json.loads(
    """[
    {"type":"function","name":"pin","stateMutability":"nonpayable",
     "inputs":[{"name":"trader","type":"address"},{"name":"decisionId","type":"bytes32"},
               {"name":"contentHash","type":"bytes32"},{"name":"occurredAt","type":"uint64"}],
     "outputs":[]},
    {"type":"function","name":"isPinned","stateMutability":"view",
     "inputs":[{"name":"trader","type":"address"},{"name":"decisionId","type":"bytes32"}],
     "outputs":[{"name":"","type":"bool"}]},
    {"type":"event","name":"DecisionPinned","anonymous":false,
     "inputs":[{"indexed":true,"name":"trader","type":"address"},
               {"indexed":true,"name":"decisionId","type":"bytes32"},
               {"indexed":false,"name":"contentHash","type":"bytes32"},
               {"indexed":false,"name":"occurredAt","type":"uint64"}]}
]"""
)


PAYMENT_ROUTER_ABI = json.loads(
    """[
    {"type":"event","name":"Split","anonymous":false,
     "inputs":[{"indexed":true,"name":"buyer","type":"address"},
               {"indexed":true,"name":"trader","type":"address"},
               {"indexed":false,"name":"totalUsdc","type":"uint256"},
               {"indexed":false,"name":"traderShare","type":"uint256"},
               {"indexed":false,"name":"protocolShare","type":"uint256"},
               {"indexed":true,"name":"decisionHash","type":"bytes32"}]}
]"""
)


ACCESS_GATE_ABI = json.loads(
    """[
    {"type":"event","name":"DecisionAccessed","anonymous":false,
     "inputs":[{"indexed":true,"name":"buyer","type":"address"},
               {"indexed":true,"name":"trader","type":"address"},
               {"indexed":true,"name":"decisionId","type":"bytes32"},
               {"indexed":false,"name":"contentHash","type":"bytes32"},
               {"indexed":false,"name":"priceUsdc","type":"uint256"},
               {"indexed":false,"name":"tier","type":"uint8"}]}
]"""
)


class ChainClient:
    """Lazy chain client. In demo_mode the methods return fake but consistent data."""

    def __init__(self) -> None:
        self.demo = settings.demo_mode or not settings.arc_rpc_url
        self.w3: AsyncWeb3 | None = None
        self.account = None
        self.pointer = None
        self.router = None
        self.gate = None
        if not self.demo:
            self.w3 = AsyncWeb3(AsyncHTTPProvider(settings.arc_rpc_url))
            if settings.listener_hash_pinner_key:
                self.account = Account.from_key(settings.listener_hash_pinner_key)
            if settings.decision_pointer_address:
                self.pointer = self.w3.eth.contract(
                    address=AsyncWeb3.to_checksum_address(settings.decision_pointer_address),
                    abi=DECISION_POINTER_ABI,
                )
            if settings.payment_router_address:
                self.router = self.w3.eth.contract(
                    address=AsyncWeb3.to_checksum_address(settings.payment_router_address),
                    abi=PAYMENT_ROUTER_ABI,
                )
            if settings.access_gate_address:
                self.gate = self.w3.eth.contract(
                    address=AsyncWeb3.to_checksum_address(settings.access_gate_address),
                    abi=ACCESS_GATE_ABI,
                )

    async def pin_decision(
        self, trader: str, decision_id_hex: str, content_hash_hex: str, occurred_at_unix: int
    ) -> str:
        """Pin one decision hash. Returns the tx hash hex (or 'demo:<id>').

        Two non-obvious correctness details:

          - Nonce read from 'pending', not 'latest': back-to-back pins inside
            one batch would otherwise reuse the same nonce while the previous
            tx is still in the mempool ('replacement transaction underpriced').
          - Wait for the receipt and assert status==1: a tx that lands but
            reverts (e.g. AlreadyPinned) must surface as an exception so the
            caller doesn't mark the row pinned in the DB and silently skip the
            real on-chain write next pass.
        """
        if self.demo or not (self.pointer and self.account):
            return "demo:" + decision_id_hex[:18]
        nonce = await self.w3.eth.get_transaction_count(self.account.address, "pending")
        gas_price = await self.w3.eth.gas_price
        tx = await self.pointer.functions.pin(
            AsyncWeb3.to_checksum_address(trader),
            bytes.fromhex(decision_id_hex.removeprefix("0x")),
            bytes.fromhex(content_hash_hex.removeprefix("0x")),
            int(occurred_at_unix),
        ).build_transaction({
            "from": self.account.address,
            "nonce": nonce,
            "chainId": settings.arc_chain_id,
            "gas": 200_000,
            "maxFeePerGas": gas_price * 2,
            "maxPriorityFeePerGas": gas_price,
        })
        signed = self.account.sign_transaction(tx)
        h = await self.w3.eth.send_raw_transaction(signed.raw_transaction)
        receipt = await self.w3.eth.wait_for_transaction_receipt(h, timeout=30)
        if receipt["status"] != 1:
            raise RuntimeError(f"pin reverted: tx={h.hex()} block={receipt['blockNumber']}")
        return h.hex()

    async def pin_decision_idempotent(
        self, trader: str, decision_id_hex: str, content_hash_hex: str, occurred_at_unix: int
    ) -> str:
        """pin_decision + pre-check: if the (trader, decisionId) is already
        pinned on chain (from a previous listener instance), don't re-submit
        the tx — the contract reverts AlreadyPinned, which would force the
        pinner to retry forever. Stamp the DB with a synthetic 'reused:' tx
        hash and move on.
        """
        if self.demo or not (self.pointer and self.account):
            return await self.pin_decision(trader, decision_id_hex, content_hash_hex, occurred_at_unix)
        already = await self.pointer.functions.isPinned(
            AsyncWeb3.to_checksum_address(trader),
            bytes.fromhex(decision_id_hex.removeprefix("0x")),
        ).call()
        if already:
            return "reused:" + decision_id_hex[:18]
        return await self.pin_decision(trader, decision_id_hex, content_hash_hex, occurred_at_unix)

    async def follow_payment_events(self, on_split, on_access) -> None:
        """Long-lived task: poll PaymentRouter.Split + AccessGate.DecisionAccessed."""
        import asyncio

        if self.demo or not (self.router and self.gate and self.w3):
            log.info("chain.events.skipped", reason="demo-or-not-configured")
            return
        try:
            last_block = await self.w3.eth.block_number
            log.info("chain.events.started", from_block=last_block)
        except Exception as e:
            log.error("chain.events.failed_to_start", error=repr(e))
            return

        while True:
            try:
                head = await self.w3.eth.block_number
                if head <= last_block:
                    await asyncio.sleep(1)
                    continue
                split_logs = await self.router.events.Split().get_logs(
                    from_block=last_block + 1, to_block=head
                )
                for ev in split_logs:
                    await on_split(ev)
                access_logs_ = await self.gate.events.DecisionAccessed().get_logs(
                    from_block=last_block + 1, to_block=head
                )
                if access_logs_:
                    log.info("chain.events.access_seen", n=len(access_logs_), block=head)
                for ev in access_logs_:
                    await on_access(ev)
                last_block = head
            except Exception as e:
                log.error("chain.events.loop_error", error=repr(e))
                await asyncio.sleep(2)


chain = ChainClient()
