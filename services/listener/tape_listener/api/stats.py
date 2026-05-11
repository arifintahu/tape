"""Marketplace + dashboard summary endpoints."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter
from sqlalchemy import func, select

from ..db import AccessLog, Decision, Payment, Trader, async_session

router = APIRouter()


@router.get("/stats")
async def global_stats() -> dict:
    """Powers the landing-page metrics row."""
    async with async_session() as s:
        cutoff = datetime.now(timezone.utc) - timedelta(days=30)
        traders = (await s.execute(select(func.count(Trader.address)))).scalar_one()
        decisions = (
            await s.execute(
                select(func.count(Decision.id)).where(Decision.occurred_at >= cutoff)
            )
        ).scalar_one()
        volume = (
            await s.execute(
                select(func.coalesce(func.sum(Decision.size_usd), 0)).where(
                    Decision.occurred_at >= cutoff
                )
            )
        ).scalar_one()
        paid = (
            await s.execute(select(func.coalesce(func.sum(Payment.total_usdc), 0)))
        ).scalar_one()
        return {
            "traders": int(traders),
            "decisions_30d": int(decisions),
            "volume_30d_usd": float(volume),
            "paid_out_usdc": float(paid),
        }


@router.get("/buyers/{trader}")
async def buyers_for_trader(trader: str) -> dict:
    """Trader dashboard — 'Who's buying' table."""
    trader = trader.lower()
    async with async_session() as s:
        rows = (
            await s.execute(
                select(
                    AccessLog.buyer,
                    func.count(AccessLog.id),
                    func.coalesce(func.sum(AccessLog.price_usdc), 0),
                    func.max(AccessLog.served_at),
                )
                .where(AccessLog.trader_addr == trader)
                .group_by(AccessLog.buyer)
                .order_by(func.sum(AccessLog.price_usdc).desc())
            )
        ).all()
        return {
            "trader": trader,
            "buyers": [
                {
                    "buyer": b,
                    "queries": int(q or 0),
                    "spend_usdc": float(s or 0),
                    "last_seen": (lt.isoformat() if lt else None),
                }
                for b, q, s, lt in rows
            ],
        }
