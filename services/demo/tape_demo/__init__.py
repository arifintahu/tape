"""Tape RL demo — untrained baseline vs Tape-supervised agent.

Designed to be the demo arc for the hackathon pitch:

    1. Generate a synthetic price series.
    2. Train Agent A (random-policy baseline) on it.
    3. Connect to a running Tape SDK and pull supervised decisions for the
       same period; compute imitation-augmented gradients.
    4. Train Agent B with imitation loss.
    5. Plot equity curves, Sharpe, win rate, max DD side-by-side.

The math is intentionally tiny — this isn't a real trading paper, it's a
believable demo that fits in one screen and runs end-to-end in <30 seconds.
"""

__all__ = []
