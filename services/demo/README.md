# tape-rl-demo

Tiny RL trading agent that visibly improves once it's fed `tape-sdk` decisions
as supervision. Designed to be the hackathon's demo arc.

## Run it

```bash
cd services/demo
python -m venv .venv && source .venv/bin/activate
pip install -e .
pip install -e ../../packages/sdk     # tape-sdk

# Synthetic supervisor (no listener required)
python -m tape_demo.run

# Live tape signal — boot services/listener first
python -m tape_demo.run --tape --trader 0xa1f2000000000000000000000000000000008e3c
```

Outputs to `artifacts/`:

* `equity.png` — equity curves for `baseline` (dashed) vs `tape-trained` (solid)
* `metrics.txt` — Sharpe / win-rate / drawdown comparison
* `run.json` — machine-readable summary used by the demo video script

## What's actually happening

* **`market.py`** — synthetic price series with a regime-switching drift; an
  `Env` with `{LONG, FLAT, SHORT}` actions and `bps` fees.
* **`agent.py`** — tabular softmax policy with REINFORCE updates and an
  optional cross-entropy "imitation" pass keyed on Tape decisions.
* **`run.py`** — trains agent A (REINFORCE only), then agent B (REINFORCE +
  Tape imitation), plots both, prints the lift.

The agents are deliberately tiny. The point is the *shape* of the lift, not
trading-grade alpha — the comparison maps 1:1 to the design's `RLDemo` panel.
