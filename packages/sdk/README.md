# tape-sdk

> The buyer surface for [Tape](../../) — a marketplace where AI agents pay traders for their decisions, settled on Arc.

## Install

```bash
pip install tape-sdk      # once published
# or, from the monorepo:
pip install -e packages/sdk
```

## Five-line example

```python
import tape

stream = tape.subscribe(
    trader_addr="0xa1f2000000000000000000000000000000008e3c",
    max_per_query=1.50,        # USDC cap per decision
    delay_tolerance="realtime",
)

for decision in stream:
    agent.observe(decision)
    replay_buffer.add(decision)
    # USDC is auto-charged via Arc on each iteration
```

`stream.spent_usdc` and `stream.received_count` are live counters you can show
in your training loop, just like the SDK panel in `plan/design/project/sdk.jsx`.

## Demo mode (default)

By default the SDK talks to a local listener on `http://localhost:8000` with no
chain calls — perfect for development. Boot the listener:

```bash
cd services/listener && uvicorn tape_listener.main:app --reload
python packages/sdk/examples/quickstart.py
```

## Live mode

Set the env vars below and the SDK signs `AccessGate.requestDecision()` per
decision; the listener serves content only after observing the matching
`DecisionAccessed` event.

```bash
export TAPE_DEMO_MODE=0
export TAPE_API_URL=https://api.tape.xyz
export ARC_RPC_URL=https://rpc.arc.network
export ARC_CHAIN_ID=2024
export USDC_ADDRESS=0x...
export ACCESS_GATE_ADDRESS=0x...
export PAYMENT_ROUTER_ADDRESS=0x...
export TAPE_BUYER_PRIVATE_KEY=0x...        # never commit this
export TAPE_BUYER_USDC_ALLOWANCE=50
```

The first call tops up your USDC allowance to `TAPE_BUYER_USDC_ALLOWANCE` if it's
below; subsequent decisions pay-per-query without re-prompting for an approval.

## API

### Streams
- `tape.subscribe(addr, max_per_query=..., delay_tolerance=...)` — one trader.
- `tape.basket([addrs], ...)` — many traders, interleaved.
- `tape.aggregate("top-10", ...)` — Sharpe-ranked aggregate feed.

### Catalog
- `tape.Tape().list_traders(min_sharpe=0.5, limit=50)` — marketplace browse.
- `tape.Tape().trader(addr)` — profile + 30-day earnings.

### Types
- `tape.Decision` — pydantic model with `side`, `size_usd`, `leverage`,
  `entry_px`, `exit_px`, `realized_pnl`, `hold_ms`, plus `is_closed` /
  `time_to_exit` derived properties.

## CLI

```bash
tape auth --wallet 0xBuyer...c92F
tape stream 0xa1f2... --max-per 1.50
tape top -n 10
```
