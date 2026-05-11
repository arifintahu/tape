from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from ..db import AccessLog, Trader, async_session
from ..ranking import (
    aggregate_top_n,
    apply_filters,
    rank_by_sharpe,
    trader_stats,
)

router = APIRouter()


@router.get("/traders")
async def list_traders(
    min_volume_usd: float = Query(0, ge=0),
    min_sharpe: float = Query(0, ge=0),
    limit: int = Query(50, le=200),
):
    """Marketplace browse — Sharpe-ranked + filtered."""
    async with async_session() as s:
        rows = await trader_stats(s)
    rows = rank_by_sharpe(apply_filters(rows, min_volume_usd, min_sharpe))[:limit]
    return {"traders": rows, "count": len(rows)}


@router.get("/traders/top")
async def top_aggregate(n: int = Query(10, le=50)):
    """Aggregate feed — N best by Sharpe, used by tape.aggregate(...)."""
    async with async_session() as s:
        rows = await trader_stats(s)
    return {"top": aggregate_top_n(rows, n=n), "n": n}


@router.get("/traders/{address}")
async def trader_detail(address: str):
    address = address.lower()
    async with async_session() as s:
        t = (
            await s.execute(select(Trader).where(Trader.address == address))
        ).scalar_one_or_none()
        if t is None:
            raise HTTPException(404, "trader not found")
        rows = await trader_stats(s)
        stats = next((r for r in rows if r["address"] == address), None)
        # `trader_stats` always emits a row per trader in the DB, so stats is
        # only None for the impossible case of a race between the lookup
        # above and the stats query — synthesize a zero-stats record so the
        # response shape stays stable for the client.
        if stats is None:
            stats = {
                "address": t.address,
                "handle": t.handle,
                "decisions": 0,
                "closed": 0,
                "win_rate": 0.0,
                "sharpe": 0.0,
                "pnl_30d": 0.0,
                "avg_size_usd": 0.0,
                "focus": (t.focus or "").split(",") if t.focus else [],
                "style": t.style,
                "accent_color": t.accent_color,
                "price_per_decision_usdc": t.price_per_decision_usdc,
                "verified": t.verified,
            }
        # earnings (sum of access_logs, since payments may lag in demo)
        earned = (
            await s.execute(
                select(func.coalesce(func.sum(AccessLog.price_usdc), 0)).where(
                    AccessLog.trader_addr == address
                )
            )
        ).scalar_one()
        return {"trader": stats, "earned_usdc": float(earned or 0)}
