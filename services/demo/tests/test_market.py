"""Market simulation invariants — these are the assumptions the demo's
RL-lift narrative depends on, so we lock them down explicitly.
"""

from __future__ import annotations

import numpy as np

from tape_demo.market import OBS_LOOKBACK, Env, equity_curve, make_prices


def test_make_prices_deterministic():
    """Same seed → identical price series, every run."""
    px1, rg1 = make_prices(n=512, seed=1313)
    px2, rg2 = make_prices(n=512, seed=1313)
    assert np.array_equal(px1, px2)
    assert np.array_equal(rg1, rg2)


def test_make_prices_different_seeds_diverge():
    px1, _ = make_prices(n=256, seed=1)
    px2, _ = make_prices(n=256, seed=2)
    assert not np.array_equal(px1, px2)


def test_regime_takes_only_two_values():
    _, rg = make_prices(n=1024, seed=42)
    # Tail of the array can be 0-padded if regime cycle didn't fill — only
    # check positions actually written by the loop.
    nonzero = rg[rg != 0]
    assert set(np.unique(nonzero).tolist()) <= {-1, 1}


def test_oracle_outperforms_random_actions():
    """Acting on the regime label should beat acting randomly.

    This is the demo's whole premise: the supervisor's signal contains usable
    alpha. If a perfect-info oracle can't beat random, the demo's lift number
    is meaningless.
    """
    px, regime = make_prices(n=1024, seed=1313)
    rng = np.random.default_rng(0)
    random_actions = rng.choice([-1, 0, 1], size=len(px))
    oracle_eq = equity_curve(regime, px)
    random_eq = equity_curve(random_actions, px)
    assert oracle_eq[-1] > random_eq[-1]
    assert oracle_eq[-1] > 1.5  # the oracle should clear the demo's claim


def test_equity_curve_starts_at_one():
    px, _ = make_prices(n=128, seed=0)
    eq = equity_curve(np.zeros(len(px), dtype=int), px)
    assert eq[0] == 1.0
    # zero position → equity stays at 1 (no fees if no rebalance)
    assert abs(eq[-1] - 1.0) < 1e-9


def test_env_obs_zero_during_warmup():
    px, _ = make_prices(n=256, seed=0)
    env = Env(px)
    obs = env.reset()
    assert obs == 0  # t < OBS_LOOKBACK


def test_env_step_advances_time():
    px, _ = make_prices(n=256, seed=0)
    env = Env(px)
    env.reset()
    env.step(1)
    assert env.t == 1
    assert env.pos == 1


def test_env_done_at_end():
    px, _ = make_prices(n=64, seed=0)
    env = Env(px)
    env.reset()
    done = False
    steps = 0
    while not done and steps < 200:
        _, _, done = env.step(0)
        steps += 1
    assert done
    assert steps < 200
