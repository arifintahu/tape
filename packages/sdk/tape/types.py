"""Buyer-side schema. Mirrors the Decision shape served by the listener."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict


class Side(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"
    CLOSE = "CLOSE"
    ADJUST = "ADJUST"


DelayTolerance = Literal["realtime", "1m", "5m", "1h", "1d"]


class Decision(BaseModel):
    """Trader decision delivered by the SDK.

    Designed to be useful as an RL observation out-of-the-box: side as enum,
    sizes as floats, optional realized PnL/hold for closed positions.
    """

    model_config = ConfigDict(extra="ignore")

    schema_version: int = 1
    decision_id: str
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
    hash: str | None = None
    pinned_tx: str | None = None

    @property
    def is_closed(self) -> bool:
        return self.exit_px is not None or self.realized_pnl is not None

    @property
    def time_to_exit(self) -> float | None:
        """Seconds from entry to exit (None while open). Useful as a label."""
        if self.hold_ms is None:
            return None
        return self.hold_ms / 1000.0
