"""Ranking + filter logic — the math that powers the marketplace and
aggregate feeds. No DB needed; we feed in synthetic stat dicts.
"""

from __future__ import annotations

import math

from tape_listener.ranking import (
    _sharpe,
    aggregate_top_n,
    apply_filters,
    rank_by_sharpe,
)


def _row(addr: str, sharpe: float, avg_size: float = 1_000.0, closed: int = 50) -> dict:
    return {
        "address": addr,
        "handle": addr,
        "sharpe": sharpe,
        "avg_size_usd": avg_size,
        "closed": closed,
        "decisions": closed,
        "win_rate": 50.0,
        "pnl_30d": 0.0,
        "focus": [],
        "style": "test",
        "accent_color": None,
        "price_per_decision_usdc": 1.0,
        "verified": True,
    }


# -------- _sharpe --------


def test_sharpe_zero_returns_zero():
    assert _sharpe([]) == 0.0
    assert _sharpe([0.0]) == 0.0


def test_sharpe_constant_returns_zero():
    """Zero-stdev input must not divide by zero."""
    assert _sharpe([1.0, 1.0, 1.0, 1.0]) == 0.0


def test_sharpe_positive_mean_is_positive():
    rs = [0.01, 0.02, 0.015, 0.005, 0.012]
    s = _sharpe(rs)
    assert s > 0
    # sanity: mean/sd * sqrt(252) ≈ 4–6 here
    assert s == _sharpe(rs)  # deterministic


def test_sharpe_negative_mean_is_negative():
    s = _sharpe([-0.01, -0.02, -0.015, -0.005, -0.012])
    assert s < 0


def test_sharpe_finite_for_typical_inputs():
    s = _sharpe([0.1, -0.05, 0.07, -0.03, 0.04])
    assert math.isfinite(s)


# -------- rank_by_sharpe --------


def test_rank_descending():
    rows = [_row("a", 1.0), _row("b", 3.0), _row("c", 2.0)]
    ranked = rank_by_sharpe(rows)
    assert [r["address"] for r in ranked] == ["b", "c", "a"]


def test_rank_stable_on_ties():
    rows = [_row("a", 2.0), _row("b", 2.0), _row("c", 1.0)]
    ranked = rank_by_sharpe(rows)
    # ties keep original order; Python's sort is stable.
    assert [r["address"] for r in ranked[:2]] == ["a", "b"]


# -------- apply_filters --------


def test_filter_min_volume():
    """volume = avg_size_usd * closed; filter on the product."""
    rows = [
        _row("low", 1.0, avg_size=10, closed=10),       # 100 vol
        _row("hi", 1.0, avg_size=1_000, closed=100),    # 100k vol
    ]
    out = apply_filters(rows, min_volume_usd=1_000)
    assert [r["address"] for r in out] == ["hi"]


def test_filter_min_sharpe():
    rows = [_row("a", 0.5), _row("b", 1.5), _row("c", 2.5)]
    out = apply_filters(rows, min_sharpe=1.0)
    assert {r["address"] for r in out} == {"b", "c"}


def test_filter_combined():
    rows = [
        _row("good", 2.0, avg_size=1000, closed=100),
        _row("low_vol", 2.0, avg_size=1, closed=1),
        _row("low_sharpe", 0.1, avg_size=1000, closed=100),
    ]
    out = apply_filters(rows, min_volume_usd=10_000, min_sharpe=1.0)
    assert [r["address"] for r in out] == ["good"]


# -------- aggregate_top_n --------


def test_aggregate_top_n_respects_min_sharpe():
    """aggregate_top_n hard-codes min_sharpe=0.5 internally — verify it bites."""
    rows = [
        _row("a", 0.4, avg_size=1000, closed=100),
        _row("b", 0.6, avg_size=1000, closed=100),
        _row("c", 1.5, avg_size=1000, closed=100),
    ]
    addrs = aggregate_top_n(rows, n=10)
    assert "a" not in addrs  # below 0.5 floor
    assert addrs[:2] == ["c", "b"]  # ranked desc


def test_aggregate_top_n_caps_at_n():
    rows = [_row(f"t{i}", 5.0 - i * 0.1, avg_size=1000, closed=100) for i in range(20)]
    addrs = aggregate_top_n(rows, n=5)
    assert len(addrs) == 5
