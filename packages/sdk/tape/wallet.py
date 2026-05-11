"""Wallet + USDC programmable allowance.

A buyer pre-approves PaymentRouter for some USDC budget. The SDK then triggers
AccessGate.requestDecision() per decision, which pulls USDC from the buyer
inside that allowance — no per-query approval signature required.
"""

from __future__ import annotations

import json
from dataclasses import dataclass

from eth_account import Account
from web3 import Web3


USDC_ABI = json.loads(
    """[
    {"type":"function","name":"approve","stateMutability":"nonpayable",
     "inputs":[{"name":"spender","type":"address"},{"name":"amount","type":"uint256"}],
     "outputs":[{"name":"","type":"bool"}]},
    {"type":"function","name":"allowance","stateMutability":"view",
     "inputs":[{"name":"owner","type":"address"},{"name":"spender","type":"address"}],
     "outputs":[{"name":"","type":"uint256"}]},
    {"type":"function","name":"balanceOf","stateMutability":"view",
     "inputs":[{"name":"","type":"address"}],
     "outputs":[{"name":"","type":"uint256"}]},
    {"type":"function","name":"decimals","stateMutability":"view","inputs":[],
     "outputs":[{"name":"","type":"uint8"}]}
]"""
)


ACCESS_GATE_ABI = json.loads(
    """[
    {"type":"function","name":"requestDecision","stateMutability":"nonpayable",
     "inputs":[{"name":"trader","type":"address"},{"name":"decisionId","type":"bytes32"}],
     "outputs":[{"name":"priceUsdc","type":"uint256"}]}
]"""
)


@dataclass
class ChainConfig:
    rpc_url: str
    chain_id: int
    usdc: str
    access_gate: str
    payment_router: str

    @classmethod
    def from_env(cls) -> "ChainConfig | None":
        import os

        rpc = os.environ.get("ARC_RPC_URL", "")
        usdc = os.environ.get("USDC_ADDRESS", "")
        gate = os.environ.get("ACCESS_GATE_ADDRESS", "")
        router = os.environ.get("PAYMENT_ROUTER_ADDRESS", "")
        if not (rpc and usdc and gate and router):
            return None
        return cls(
            rpc_url=rpc,
            chain_id=int(os.environ.get("ARC_CHAIN_ID", "31337")),
            usdc=usdc,
            access_gate=gate,
            payment_router=router,
        )


class BuyerWallet:
    """Thin wrapper around eth_account + web3 for the buyer flows."""

    def __init__(self, private_key: str, cfg: ChainConfig):
        self.account = Account.from_key(private_key)
        self.cfg = cfg
        self.w3 = Web3(Web3.HTTPProvider(cfg.rpc_url))
        self.usdc = self.w3.eth.contract(address=Web3.to_checksum_address(cfg.usdc), abi=USDC_ABI)
        self.gate = self.w3.eth.contract(
            address=Web3.to_checksum_address(cfg.access_gate), abi=ACCESS_GATE_ABI
        )

    @property
    def address(self) -> str:
        return self.account.address.lower()

    def usdc_balance(self) -> float:
        raw = self.usdc.functions.balanceOf(self.account.address).call()
        return raw / 1e6

    def allowance(self) -> float:
        raw = self.usdc.functions.allowance(
            self.account.address, Web3.to_checksum_address(self.cfg.payment_router)
        ).call()
        return raw / 1e6

    def ensure_allowance(self, target_usdc: float) -> str | None:
        """Top up USDC allowance to `target_usdc` if current is below.

        Returns the approval tx hash, or None if no top-up was needed.
        """
        cur = self.allowance()
        if cur >= target_usdc:
            return None
        target_raw = int(target_usdc * 1e6)
        tx = self.usdc.functions.approve(
            Web3.to_checksum_address(self.cfg.payment_router), target_raw
        ).build_transaction(self._tx_base())
        signed = self.account.sign_transaction(tx)
        h = self.w3.eth.send_raw_transaction(signed.raw_transaction)
        self.w3.eth.wait_for_transaction_receipt(h)
        return h.hex()

    def request_decision(self, trader: str, decision_id_hex: str) -> str:
        """Calls AccessGate.requestDecision; returns tx hash."""
        tx = self.gate.functions.requestDecision(
            Web3.to_checksum_address(trader),
            bytes.fromhex(decision_id_hex.removeprefix("0x")),
        ).build_transaction(self._tx_base())
        signed = self.account.sign_transaction(tx)
        h = self.w3.eth.send_raw_transaction(signed.raw_transaction)
        self.w3.eth.wait_for_transaction_receipt(h)
        return h.hex()

    def _tx_base(self) -> dict:
        return {
            "from": self.account.address,
            "nonce": self.w3.eth.get_transaction_count(self.account.address),
            "chainId": self.cfg.chain_id,
            "gas": 250_000,
            "maxFeePerGas": self.w3.eth.gas_price,
            "maxPriorityFeePerGas": self.w3.eth.gas_price,
        }
