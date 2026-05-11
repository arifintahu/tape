"""Hyperliquid websocket listener.

Subscribes to the public `userEvents` and `webData2` streams for whitelisted
addresses, parses position deltas into `Decision` records, persists them, and
hands the new decision off to the chain pinner. Reconnects with exponential
backoff; in demo_mode the listener stays asleep.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import uuid
from datetime import datetime, timezone

import structlog
from sqlalchemy import select
from tenacity import AsyncRetrying, stop_never, wait_exponential

from .config import settings
from .db import Decision, async_session
from .schema import Decision as DecisionSchema
from .schema import Side

log = structlog.get_logger("tape.hl")


class HLListener:
    """Tails Hyperliquid WS for whitelisted addresses, emits Decisions."""

    def __init__(self, on_decision):
        self.addresses = settings.whitelist_addrs
        self.on_decision = on_decision
        self._task: asyncio.Task | None = None
        self._stop = asyncio.Event()

    def start(self) -> None:
        self._task = asyncio.create_task(self._run(), name="hl-listener")

    async def stop(self) -> None:
        self._stop.set()
        if self._task:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task

    async def _run(self) -> None:
        if settings.demo_mode or not self.addresses:
            log.info("hl.listener.skipped", reason="demo-mode-or-no-whitelist")
            return
        async for attempt in AsyncRetrying(
            stop=stop_never, wait=wait_exponential(multiplier=1, min=2, max=60), reraise=False
        ):
            with attempt:
                await self._connect_loop()

    async def _connect_loop(self) -> None:
        # Lazy import — websockets is only needed in non-demo paths.
        import websockets

        async with websockets.connect(settings.hl_ws_url, ping_interval=20) as ws:
            for addr in self.addresses:
                await ws.send(json.dumps({"method": "subscribe",
                                          "subscription": {"type": "userEvents", "user": addr}}))
            log.info("hl.listener.connected", n=len(self.addresses))

            while not self._stop.is_set():
                msg = await ws.recv()
                try:
                    payload = json.loads(msg)
                except json.JSONDecodeError:
                    continue
                async for d in self._parse(payload):
                    await self.on_decision(d)

    async def _parse(self, payload: dict):
        """Yield Decision records from a Hyperliquid WS payload.

        HL emits a 'fills' event per filled order containing the trader address,
        symbol (coin), side, size, leverage, and price. We treat each fill as a
        decision; a CLOSE fill ends the lifecycle of an open position.
        """
        data = payload.get("data") or {}
        fills = data.get("fills") or []
        user = (data.get("user") or "").lower()
        for f in fills:
            try:
                side_raw = f.get("side", "B").upper()
                side = Side.LONG if side_raw in ("B", "BUY", "LONG") else Side.SHORT
                if str(f.get("isClose")).lower() == "true":
                    side = Side.CLOSE
                size = float(f.get("sz", 0)) * float(f.get("px", 0))
                d = DecisionSchema(
                    decision_id=str(f.get("oid") or uuid.uuid4().hex),
                    trader_addr=user,
                    occurred_at=datetime.fromtimestamp(int(f.get("time", 0)) / 1000, tz=timezone.utc),
                    symbol=f.get("coin", "?") + "-PERP",
                    side=side,
                    size_usd=size,
                    leverage=float(f.get("lev", 1)),
                    entry_px=float(f["px"]) if "px" in f else None,
                )
                yield d
            except Exception:  # one bad fill shouldn't stall the stream
                log.exception("hl.listener.parse_failed")


async def persist_decision(d: DecisionSchema) -> None:
    """Idempotent insert: skip rows that already exist (e.g. listener restarts)."""
    async with async_session() as s:
        existing = await s.execute(
            select(Decision.id).where(Decision.decision_id == d.hex_id())
        )
        if existing.first():
            return
        s.add(
            Decision(
                decision_id=d.hex_id(),
                trader_addr=d.trader_addr,
                occurred_at=d.occurred_at,
                symbol=d.symbol,
                side=d.side.value,
                size_usd=d.size_usd,
                leverage=d.leverage,
                entry_px=d.entry_px,
                exit_px=d.exit_px,
                realized_pnl=d.realized_pnl,
                hold_ms=d.hold_ms,
                content_json=d.to_canonical_json().decode(),
                content_hash=d.hex_hash(),
            )
        )
        await s.commit()
        log.info("decision.persisted", trader=d.trader_addr, id=d.decision_id)
