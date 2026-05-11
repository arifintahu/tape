"""tape — buyer SDK.

The buyer surface is intentionally tiny:

    import tape

    stream = tape.subscribe(
        trader_addr="0xA1F2...8e3c",
        max_per_query=1.50,
        delay_tolerance="realtime",
    )
    for decision in stream:
        agent.observe(decision)
        replay_buffer.add(decision)

`subscribe` returns a `DecisionStream` — an iterator that pays USDC per item via
the buyer's connected wallet (real chain mode) or just records spend locally
(demo mode). Use `tape.basket(addrs)` for many traders, `tape.aggregate("top-10")`
for the Sharpe-ranked aggregate feed.
"""

from .client import (
    DecisionStream,
    Tape,
    aggregate,
    basket,
    subscribe,
)
from .types import Decision, DelayTolerance, Side

__all__ = [
    "Tape",
    "DecisionStream",
    "Decision",
    "Side",
    "DelayTolerance",
    "subscribe",
    "basket",
    "aggregate",
]
__version__ = "0.1.0"
