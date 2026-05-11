"""Agent invariants — softmax policy stays well-formed, imitation steers
the policy toward the demonstrated action, REINFORCE doesn't NaN.
"""

from __future__ import annotations

import numpy as np

from tape_demo.agent import ACT_VALUES, Agent


def test_policy_is_a_valid_probability_distribution():
    a = Agent(seed=7)
    for obs in (-1, 0, 1):
        p = a._policy(obs)
        assert p.shape == (3,)
        assert abs(p.sum() - 1.0) < 1e-9
        assert (p >= 0).all()


def test_imitate_pushes_logits_toward_demonstrated_action():
    """After 10 imitation passes of (obs=+1, act=+1), the policy at obs=+1
    should put most of its mass on action=+1."""
    a = Agent(seed=0)
    pairs = [(1, 1)] * 200
    for _ in range(10):
        a.imitate(pairs, weight=1.0)
    p = a._policy(1)
    plus_one_idx = ACT_VALUES.index(1)
    assert p[plus_one_idx] > 0.9


def test_imitate_does_not_perturb_other_obs_states():
    """Passes keyed on obs=+1 must not move logits at obs=-1."""
    a = Agent(seed=0)
    before = a.logits.copy()
    a.imitate([(1, 1)] * 50, weight=1.0)
    # Row for obs=-1 (idx 0) should be untouched.
    assert np.array_equal(before[0], a.logits[0])


def test_act_greedy_is_deterministic():
    a = Agent(seed=0)
    a.imitate([(1, 1)] * 50, weight=1.0)
    runs = [a.act(1, greedy=True) for _ in range(20)]
    assert len(set(runs)) == 1


def test_reinforce_finite_gradients():
    """Pathological returns (all-zero, then a single huge spike) shouldn't
    NaN the logits."""
    a = Agent(seed=0)
    traj = [(1, 1, 0.0)] * 30 + [(1, 1, 1e6)]
    a.reinforce(traj)
    assert np.isfinite(a.logits).all()
