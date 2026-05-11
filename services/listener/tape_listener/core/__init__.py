"""Pure domain — no I/O, no framework imports.

Modules in `core/` are safe to import from anywhere (workers, API,
infrastructure adapters) without circular-dep risk. They model the Tape
problem domain: what a Decision is, how to canonicalize and hash it, how
to rank traders, what magic numbers the system runs on.
"""

from .constants import (
    AGGREGATE_DEFAULT_N,
    AGGREGATE_MIN_SHARPE,
    HASH_PINNER_BATCH,
    HASH_PINNER_DEBOUNCE_S,
    LOOKBACK_DAYS,
    SEED_RNG_SEED,
)
from .ranking import (
    aggregate_top_n,
    apply_filters,
    rank_by_sharpe,
    sharpe,
    trader_stats_from_rows,
)
from .schema import Decision, Side

__all__ = [
    "Decision",
    "Side",
    "sharpe",
    "rank_by_sharpe",
    "apply_filters",
    "aggregate_top_n",
    "trader_stats_from_rows",
    "AGGREGATE_DEFAULT_N",
    "AGGREGATE_MIN_SHARPE",
    "HASH_PINNER_BATCH",
    "HASH_PINNER_DEBOUNCE_S",
    "LOOKBACK_DAYS",
    "SEED_RNG_SEED",
]
