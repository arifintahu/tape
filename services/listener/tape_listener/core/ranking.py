"""Sharpe-style ranking and quality filters — pure functions over plain dicts.

Splitting these from the DB layer means the API tests don't need a database
to exercise the math, and the math doesn't take an implicit dependency on
SQLAlchemy session lifecycle.
"""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Iterable, Mapping, Sequence

from .constants import AGGREGATE_DEFAULT_N, AGGREGATE_MIN_SHARPE


def sharpe(returns: Iterable[float]) -> float:
    """Naive annualized Sharpe: mean / stdev * sqrt(252). Returns 0 if stdev is 0.

    Edge cases: empty / single-sample returns 0; constant returns also 0
    (zero stdev). Matches the contract every test in `test_ranking.py` locks.
    """
    rs = list(returns)
    if len(rs) < 2:
        return 0.0
    m = sum(rs) / len(rs)
    var = sum((r - m) ** 2 for r in rs) / (len(rs) - 1)
    sd = math.sqrt(var)
    if sd == 0:
        return 0.0
    return (m / sd) * math.sqrt(252)


def rank_by_sharpe(rows: Sequence[Mapping]) -> list[dict]:
    """Sort by Sharpe descending. Stable on ties (Python's sort is stable)."""
    return sorted(rows, key=lambda r: r["sharpe"], reverse=True)


def apply_filters(
    rows: Sequence[Mapping],
    min_volume_usd: float = 0,
    min_sharpe: float = 0,
) -> list[dict]:
    """Quality filters used by `/traders` and the aggregate feed."""
    return [
        dict(r)
        for r in rows
        if (r["avg_size_usd"] * r["closed"]) >= min_volume_usd and r["sharpe"] >= min_sharpe
    ]


def aggregate_top_n(rows: Sequence[Mapping], n: int = AGGREGATE_DEFAULT_N) -> list[str]:
    """Trader addresses for the 'Top N by Sharpe' aggregate feed.

    Always applies the `AGGREGATE_MIN_SHARPE` floor so a low-Sharpe outlier
    can't pollute a curated feed even if the caller forgot to filter.
    """
    filtered = apply_filters(rows, min_sharpe=AGGREGATE_MIN_SHARPE)
    return [r["address"] for r in rank_by_sharpe(filtered)[:n]]


# ---- DB-aware adapter (kept here so callers don't need to know the columns) ----


def trader_stats_from_rows(traders: Sequence, decisions: Sequence) -> list[dict]:
    """Aggregate decisions per trader into the marketplace summary shape.

    Inputs are duck-typed (anything with `.address`, `.handle`, … on traders;
    `.trader_addr`, `.realized_pnl`, … on decisions) so this function stays
    importable without bringing the SQLAlchemy models along.
    """
    by_addr: dict[str, list] = defaultdict(list)
    for d in decisions:
        by_addr[d.trader_addr].append(d)

    out: list[dict] = []
    for t in traders:
        ds = by_addr.get(t.address, [])
        closed = [d for d in ds if d.realized_pnl is not None]
        wins = sum(1 for d in closed if (d.realized_pnl or 0) > 0)
        win_rate = (wins / len(closed) * 100) if closed else 0.0
        pnl_total = sum(d.realized_pnl or 0 for d in closed)
        s = sharpe([d.realized_pnl or 0 for d in closed])
        avg_size = sum(d.size_usd for d in ds) / len(ds) if ds else 0.0

        out.append(
            {
                "address": t.address,
                "handle": t.handle,
                "decisions": len(ds),
                "closed": len(closed),
                "win_rate": round(win_rate, 1),
                "sharpe": round(s, 2),
                "pnl_30d": round(pnl_total, 2),
                "avg_size_usd": round(avg_size, 2),
                "focus": (t.focus or "").split(",") if t.focus else [],
                "style": t.style,
                "accent_color": t.accent_color,
                "price_per_decision_usdc": t.price_per_decision_usdc,
                "verified": t.verified,
            }
        )
    return out
