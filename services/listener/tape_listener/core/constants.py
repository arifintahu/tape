"""Magic numbers that previously lived as inline literals across the codebase.

Anything tunable by ops (batch sizes, time windows, gas limits) belongs here
so a reader can audit the system's knobs in one file.
"""

from __future__ import annotations

# ---- Hash pinner ----

#: Pin at most this many decisions per chain RPC pass; keeps gas usage civilised
#: when the listener is catching up after a restart.
HASH_PINNER_BATCH: int = 16

#: Sleep this long between pinner passes when there's nothing to do.
HASH_PINNER_DEBOUNCE_S: float = 0.75

#: Seconds to wait for a pin transaction's receipt before giving up.
PIN_RECEIPT_TIMEOUT_S: int = 30

#: Gas limit for `DecisionPointer.pin(...)` — comfortably above its measured
#: ~50k cost, with headroom for stack-temp warming on cold contracts.
PIN_GAS_LIMIT: int = 200_000

# ---- Ranking / marketplace ----

#: Window for "30-day" Sharpe / win-rate / volume aggregations.
LOOKBACK_DAYS: int = 30

#: Top-N aggregate feed defaults: `tape.aggregate("top-10")` calls
#: `/traders/top?n=10` which then filters by `min_sharpe = AGGREGATE_MIN_SHARPE`.
AGGREGATE_DEFAULT_N: int = 10

#: Don't include sub-mediocre traders in aggregate feeds even if requested.
AGGREGATE_MIN_SHARPE: float = 0.5

# ---- Listener / seed ----

#: Deterministic RNG seed for the demo seed (matches AGORA passphrase 1313).
SEED_RNG_SEED: int = 1313

#: Number of synthetic decisions per trader in the demo seed.
SEED_DECISIONS_PER_TRADER: int = 200

# ---- Chain event tail ----

#: Sleep when no new blocks have arrived since the last poll.
CHAIN_TAIL_IDLE_SLEEP_S: float = 1.0

#: Recover delay when the chain RPC errors out before retrying.
CHAIN_TAIL_ERROR_SLEEP_S: float = 2.0

# ---- HTTP / API ----

#: Max items per `GET /decisions/{trader}` page.
MAX_DECISION_PAGE_SIZE: int = 500

#: Default items per page when the buyer doesn't specify.
DEFAULT_DECISION_PAGE_SIZE: int = 50

#: Server-sent-events poll interval for `/stream/{trader}`.
SSE_POLL_INTERVAL_S: float = 1.5
