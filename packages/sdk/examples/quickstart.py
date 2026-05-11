"""tape — five-line example from the SDK docs.

Run a local listener first (services/listener), then:

    pip install -e ./packages/sdk
    python packages/sdk/examples/quickstart.py
"""

import tape

stream = tape.subscribe(
    trader_addr="0xa1f2000000000000000000000000000000008e3c",
    max_per_query=1.50,
    delay_tolerance="realtime",
)

for i, decision in enumerate(stream):
    print(
        f"{decision.side.value:5s} {decision.symbol:12s} "
        f"size=${decision.size_usd:>10,.0f}  lev={decision.leverage:.0f}x  "
        f"@ {decision.entry_px}"
    )
    if i + 1 >= 8:
        break

print(f"\nreceived={stream.received_count}  spent=${stream.spent_usdc:.2f}")
