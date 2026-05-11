"""Compat shim — `tape_listener.ranking` re-exports from `core.ranking` and
provides the DB-aware `trader_stats(session)` helper that the API still uses.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .core.constants import LOOKBACK_DAYS
from .core.ranking import (  # noqa: F401  — re-exports
    aggregate_top_n,
    apply_filters,
    rank_by_sharpe,
    sharpe,
)
from .core.ranking import sharpe as _sharpe  # noqa: F401  — legacy private alias used by tests
from .core.ranking import trader_stats_from_rows  # noqa: F401
from .db import Decision, Trader


async def trader_stats(s: AsyncSession, lookback_days: int = LOOKBACK_DAYS) -> list[dict]:
    """Pull traders + recent decisions from the DB and aggregate into the
    marketplace summary shape. The aggregation logic itself lives in
    `core.ranking.trader_stats_from_rows` — this is just the I/O wrapper.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(days=lookback_days)
    traders = (await s.execute(select(Trader))).scalars().all()
    decisions = (
        await s.execute(select(Decision).where(Decision.occurred_at >= cutoff))
    ).scalars().all()
    return trader_stats_from_rows(traders, decisions)
