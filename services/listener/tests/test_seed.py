"""Seed idempotency — running seed_if_empty twice must not duplicate rows."""

from __future__ import annotations

import pytest
from sqlalchemy import func, select

pytestmark = pytest.mark.asyncio


async def test_seed_runs_once(app):
    """Lifespan already seeded; calling seed_if_empty again is a no-op."""
    from tape_listener.db import Decision, Trader, async_session
    from tape_listener.seed import seed_if_empty

    async with async_session() as s:
        before_t = (await s.execute(select(func.count(Trader.address)))).scalar_one()
        before_d = (await s.execute(select(func.count(Decision.id)))).scalar_one()

    await seed_if_empty()

    async with async_session() as s:
        after_t = (await s.execute(select(func.count(Trader.address)))).scalar_one()
        after_d = (await s.execute(select(func.count(Decision.id)))).scalar_one()

    assert before_t == after_t == 7
    assert before_d == after_d
