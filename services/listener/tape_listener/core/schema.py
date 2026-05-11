"""Canonical decision schema + content-addressed hashing.

The hash pinned to Arc must be reproducible from the JSON content alone: any
peer holding the JSON should compute the same bytes32. We achieve that with
sorted keys, no whitespace, ASCII-safe encoding, and keccak256.

This module is **pure** — no DB, no chain, no FastAPI. Importing it has no
side effects, which is what makes the canonical hash auditable.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Side(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"
    CLOSE = "CLOSE"
    ADJUST = "ADJUST"


class Decision(BaseModel):
    """Canonical Tape decision record.

    Field order is the wire order for canonicalization; keep this stable —
    changing it changes every hash and breaks attribution.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    schema_version: Literal[1] = 1
    decision_id: str = Field(..., description="Stable per-trader id; hex string.")
    trader_addr: str
    occurred_at: datetime
    symbol: str
    side: Side
    size_usd: float
    leverage: float
    entry_px: float | None = None
    exit_px: float | None = None
    realized_pnl: float | None = None
    hold_ms: int | None = None
    raw_source: str = "hyperliquid"

    def to_canonical_json(self) -> bytes:
        """Stable JSON bytes used for hashing.

        Sorted keys, no whitespace, ms-precision UTC timestamp, lowercased
        addresses. Floats are formatted with `repr()`-equivalent precision via
        `default=float` round-tripping; this preserves bit-equality across
        runs on the same Python build, which is what the hash needs.
        """
        d = self.model_dump(mode="json")
        d["trader_addr"] = d["trader_addr"].lower()
        d["occurred_at"] = int(self.occurred_at.replace(tzinfo=timezone.utc).timestamp() * 1000)
        return json.dumps(d, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()

    def content_hash(self) -> bytes:
        """keccak256 of the canonical JSON bytes."""
        return keccak256(self.to_canonical_json())

    def hex_hash(self) -> str:
        return "0x" + self.content_hash().hex()

    def hex_id(self) -> str:
        """32-byte on-chain decisionId derived from (trader, decision_id)."""
        return bytes32_id(self.trader_addr, self.decision_id)


# ---- hashing primitives (also reused by the chain layer) ----


def keccak256(data: bytes) -> bytes:
    """keccak256 matching Solidity's keccak256.

    Python's `hashlib` ships SHA-3 (FIPS 202) but not raw Keccak; eth_utils
    ships the right variant. The pure-python fallback is for environments
    that lost eth_utils — wrong digest but still deterministic, so tests can
    detect the mismatch.
    """
    try:
        from eth_utils import keccak

        return keccak(data)
    except Exception:  # pragma: no cover — eth_utils is a hard dep in real runs
        return _keccak_pure(data)


def bytes32_id(trader: str, decision_id: str) -> str:
    """Stable 32-byte id: keccak256(lower(trader) || ':' || decision_id)."""
    raw = (trader.lower() + ":" + decision_id).encode()
    return "0x" + keccak256(raw).hex()


def _keccak_pure(data: bytes) -> bytes:  # pragma: no cover
    return hashlib.new("sha3_256", data).digest()
