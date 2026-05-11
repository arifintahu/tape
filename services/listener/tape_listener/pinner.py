"""Hash pinner — buffers new decisions and writes their hashes to Arc.

Decisions arrive at HL speed (potentially many per second across all traders);
a per-trader batch with a small debounce keeps gas usage civilised. In demo
mode the pinner just stamps a fake tx into the DB so downstream code paths
behave the same.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import structlog
from sqlalchemy import select

from .chain import chain
from .db import Decision, async_session

log = structlog.get_logger("tape.pinner")


class Pinner:
    """Background task that pins unpinned decisions in micro-batches."""

    def __init__(self, batch_size: int = 16, debounce_s: float = 0.75):
        self.batch_size = batch_size
        self.debounce_s = debounce_s
        self._task: asyncio.Task | None = None
        self._stop = asyncio.Event()

    def start(self) -> None:
        self._task = asyncio.create_task(self._run(), name="pinner")

    async def stop(self) -> None:
        self._stop.set()
        if self._task:
            self._task.cancel()

    async def _run(self) -> None:
        while not self._stop.is_set():
            try:
                pinned = await self._pin_unpinned()
                if pinned == 0:
                    await asyncio.sleep(self.debounce_s)
            except Exception as e:
                # repr(e) renders cleanly through structlog's JSONRenderer;
                # exc_info=True alone produces an unrendered "exc_info: true"
                # under our default processor chain, which buries the cause.
                log.error("pinner.error", error=repr(e), error_type=type(e).__name__)
                await asyncio.sleep(2)

    async def _pin_unpinned(self) -> int:
        """Returns count of decisions pinned in this pass.

        Idempotent against listener restarts: if a decision is already pinned
        on chain (e.g. previous run crashed after the chain write but before
        the DB commit), we don't try to re-pin — we just stamp the row.
        """
        async with async_session() as s:
            rows = (
                await s.execute(
                    select(Decision)
                    .where(Decision.pinned_tx.is_(None))
                    .order_by(Decision.id)
                    .limit(self.batch_size)
                )
            ).scalars().all()
            if not rows:
                return 0
            for d in rows:
                tx = await chain.pin_decision_idempotent(
                    trader=d.trader_addr,
                    decision_id_hex=d.decision_id,
                    content_hash_hex=d.content_hash,
                    occurred_at_unix=int(d.occurred_at.replace(tzinfo=timezone.utc).timestamp()),
                )
                d.pinned_tx = tx
                d.pinned_at = datetime.now(timezone.utc)
                log.info("decision.pinned", id=d.decision_id, tx=tx)
            await s.commit()
            return len(rows)
