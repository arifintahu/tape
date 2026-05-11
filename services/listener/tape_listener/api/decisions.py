from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from ..access import has_paid
from ..config import settings
from ..db import AccessLog, Decision, async_session

router = APIRouter()


@router.get("/decisions/{trader}")
async def list_decisions(
    trader: str,
    limit: int = Query(50, le=500),
    since: datetime | None = None,
    preview: bool = Query(False, description="Return free-preview view (no entries/pnl)."),
):
    """Public preview list (gated content masked).

    The buyer SDK calls /decisions/{trader}/{id} for individual paid records;
    this endpoint exists for marketplace browse only.
    """
    trader = trader.lower()
    async with async_session() as s:
        q = (
            select(Decision)
            .where(Decision.trader_addr == trader)
            .order_by(Decision.occurred_at.desc())
            .limit(limit)
        )
        if since:
            q = q.where(Decision.occurred_at >= since)
        rows = (await s.execute(q)).scalars().all()
        return {
            "trader": trader,
            "count": len(rows),
            "decisions": [_view(d, preview=preview) for d in rows],
        }


@router.get("/decisions/{trader}/{decision_id}")
async def get_decision(
    trader: str,
    decision_id: str,
    request: Request,
    demo: bool = Query(False, description="Skip payment check (demo only)."),
    buyer: str = Query("", description="Buyer address; required outside demo."),
):
    """Paid decision content — only served if buyer's payment is on-chain."""
    trader = trader.lower()
    if not buyer and not (demo and settings.demo_mode):
        raise HTTPException(401, "buyer address required")
    if not await has_paid(buyer or "0x0", trader, decision_id, demo_ok=demo):
        raise HTTPException(402, "payment required — call AccessGate.requestDecision first")

    async with async_session() as s:
        d = (
            await s.execute(
                select(Decision).where(
                    Decision.trader_addr == trader, Decision.decision_id == decision_id
                )
            )
        ).scalar_one_or_none()
        if d is None:
            raise HTTPException(404, "decision not found")
        return _view(d, preview=False)


@router.get("/stream/{trader}")
async def stream_decisions(trader: str, request: Request, demo: bool = Query(False)):
    """Server-sent events of new decisions for one trader.

    The SDK uses this in long-running mode; `demo=1` skips the per-decision
    payment check but the SDK still records spend client-side so the demo
    counter ticks.
    """
    trader = trader.lower()
    if not (demo and settings.demo_mode):
        raise HTTPException(402, "stream requires demo mode or signed buyer subscription")

    async def gen():
        import asyncio

        last_seen: int = 0
        while not await request.is_disconnected():
            async with async_session() as s:
                rows = (
                    await s.execute(
                        select(Decision)
                        .where(Decision.trader_addr == trader, Decision.id > last_seen)
                        .order_by(Decision.id.asc())
                        .limit(50)
                    )
                ).scalars().all()
                for d in rows:
                    last_seen = d.id
                    yield f"data: {json.dumps(_view(d, preview=False))}\n\n"
            await asyncio.sleep(1.5)

    return StreamingResponse(gen(), media_type="text/event-stream")


# ---- shaping ----


def _view(d: Decision, preview: bool) -> dict:
    base = {
        "schema_version": 1,
        "decision_id": d.decision_id,
        "trader_addr": d.trader_addr,
        "occurred_at": d.occurred_at.replace(tzinfo=timezone.utc).isoformat(),
        "symbol": d.symbol,
        "side": d.side,
        "size_usd": d.size_usd,
        "leverage": d.leverage,
        "hash": d.content_hash,
        "pinned_tx": d.pinned_tx,
    }
    if preview:
        # ticker-tape preview — entry, exit, pnl elided.
        return base
    base.update(
        {
            "entry_px": d.entry_px,
            "exit_px": d.exit_px,
            "realized_pnl": d.realized_pnl,
            "hold_ms": d.hold_ms,
        }
    )
    return base
