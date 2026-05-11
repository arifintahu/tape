"""Synthetic single-asset price series + a minimal trading environment.

The "market" is a geometric random walk with a slow regime-switching drift
that the Tape data carries information about. The whole point of the demo is
that an agent which has access to that side-channel beats one that doesn't.
"""

from __future__ import annotations

import numpy as np

RNG_SEED = 1313  # AGORAx1313


REGIME_MEAN = 220
REGIME_STD = 50
REGIME_DRIFT = 0.0018
NOISE = 0.012


def make_prices(n: int = 1024, seed: int = RNG_SEED) -> tuple[np.ndarray, np.ndarray]:
    """Returns (prices, true_regime). Regime is +/-1 and persists for ~220 steps.

    The trader (the supervisor on Tape) sees the regime; the agent doesn't.
    Returns long enough that backward-momentum-based observations can recover
    the regime with high accuracy — that's the channel imitation rides on.
    """
    rng = np.random.default_rng(seed)
    regime = np.zeros(n, dtype=int)
    s = 1
    i = 0
    while i < n:
        run = max(120, int(rng.normal(REGIME_MEAN, REGIME_STD)))
        regime[i : i + run] = s
        s = -s
        i += run
    drift = REGIME_DRIFT * regime
    noise = rng.normal(0, NOISE, size=n)
    rets = drift + noise
    px = 100.0 * np.exp(np.cumsum(rets))
    return px, regime


def regimes(true_regime: np.ndarray) -> np.ndarray:
    """The Tape supervisor knows the current regime exactly.

    In real use this is the trader's expressed direction; in this demo we
    surface the underlying generative regime so the demo is reproducible.
    """
    return true_regime.astype(int)


OBS_LOOKBACK = 60  # spans most of one regime so the obs has signal


class Env:
    """Minimal long/flat/short env. Reward = realized PnL on each step.

    The observation is the sign of price change over `OBS_LOOKBACK` steps —
    long enough that it correlates with the regime label, so an imitation
    prior conditioned on this obs actually carries usable signal.
    """

    def __init__(self, px: np.ndarray, fee_bps: float = 1.0):
        self.px = px
        self.fee = fee_bps / 1e4
        self.t = 0
        self.pos = 0  # -1, 0, 1
        self.equity = 1.0

    def reset(self) -> int:
        self.t = 0
        self.pos = 0
        self.equity = 1.0
        return self._obs()

    def _obs(self) -> int:
        if self.t < OBS_LOOKBACK:
            return 0
        return 1 if self.px[self.t] > self.px[self.t - OBS_LOOKBACK] else -1

    def step(self, action: int) -> tuple[int, float, bool]:
        # action ∈ {-1, 0, 1}
        action = max(-1, min(1, int(action)))
        ret = 0.0
        if self.t + 1 < len(self.px):
            r = (self.px[self.t + 1] - self.px[self.t]) / self.px[self.t]
            ret = r * self.pos
            if action != self.pos:
                ret -= self.fee
            self.pos = action
            self.equity *= 1 + ret
        self.t += 1
        done = self.t + 1 >= len(self.px)
        return self._obs(), ret, done


def equity_curve(actions: np.ndarray, px: np.ndarray, fee_bps: float = 1.0) -> np.ndarray:
    fee = fee_bps / 1e4
    eq = np.ones(len(px))
    pos = 0
    for t in range(len(px) - 1):
        r = (px[t + 1] - px[t]) / px[t]
        pnl = r * pos
        if actions[t] != pos:
            pnl -= fee
            pos = int(actions[t])
        eq[t + 1] = eq[t] * (1 + pnl)
    return eq
