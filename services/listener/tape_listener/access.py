"""Access tracking.

Two cases:

  1. Real chain mode: AccessGate emits DecisionAccessed; we record it as an
     `access_logs` row keyed by (buyer, decision_id). Reads of /decisions/{...}
     check this table.
  2. Demo mode: any buyer is allowed if they hit /decisions/{trader}/{id}?demo=1
     so the SDK works against a local server with no chain.
"""

from __future__ import annotations

from datetime import datetime, timezone

import structlog
from sqlalchemy import select

from .config import settings
from .db import AccessLog, Payment, async_session

log = structlog.get_logger("tape.access")


async def record_payment(ev) -> None:
    a = ev["args"]
    async with async_session() as s:
        s.add(
            Payment(
                tx_hash=ev["transactionHash"].hex(),
                block_number=ev["blockNumber"],
                buyer=str(a["buyer"]).lower(),
                trader_addr=str(a["trader"]).lower(),
                decision_id="0x" + a["decisionHash"].hex(),
                total_usdc=float(a["totalUsdc"]) / 1e6,
                trader_share=float(a["traderShare"]) / 1e6,
                protocol_share=float(a["protocolShare"]) / 1e6,
            )
        )
        await s.commit()


async def record_access(ev) -> None:
    a = ev["args"]
    async with async_session() as s:
        s.add(
            AccessLog(
                buyer=str(a["buyer"]).lower(),
                trader_addr=str(a["trader"]).lower(),
                decision_id="0x" + a["decisionId"].hex(),
                tier=int(a["tier"]),
                price_usdc=float(a["priceUsdc"]) / 1e6,
                served_at=datetime.now(timezone.utc),
            )
        )
        await s.commit()


async def has_paid(buyer: str, trader: str, decision_id: str, demo_ok: bool = False) -> bool:
    """Source-of-truth gate for /decisions content delivery."""
    if settings.demo_mode and demo_ok:
        return True
    async with async_session() as s:
        row = await s.execute(
            select(AccessLog.id).where(
                AccessLog.buyer == buyer.lower(),
                AccessLog.trader_addr == trader.lower(),
                AccessLog.decision_id == decision_id,
            )
        )
        return row.first() is not None
