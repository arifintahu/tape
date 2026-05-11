"""Tabular policy-gradient agent with optional imitation loss.

Two-action softmax policy over the binary momentum observation. Tiny on
purpose — the point of the demo is the *shape* of the lift, not the agent.
"""

from __future__ import annotations

import numpy as np

OBS_VALUES = (-1, 0, 1)
ACT_VALUES = (-1, 0, 1)


def _idx(obs: int) -> int:
    return OBS_VALUES.index(obs)


class Agent:
    def __init__(self, lr: float = 0.05, seed: int = 0):
        self.rng = np.random.default_rng(seed)
        # logits[obs_idx, action_idx]
        self.logits = self.rng.normal(0, 0.1, size=(3, 3))
        self.lr = lr

    # ---- policy ----

    def act(self, obs: int, greedy: bool = False) -> int:
        p = self._policy(obs)
        if greedy:
            a_idx = int(np.argmax(p))
        else:
            a_idx = int(self.rng.choice(3, p=p))
        return ACT_VALUES[a_idx]

    def _policy(self, obs: int) -> np.ndarray:
        z = self.logits[_idx(obs)]
        z = z - z.max()
        e = np.exp(z)
        return e / e.sum()

    # ---- updates ----

    def reinforce(self, traj: list[tuple[int, int, float]], gamma: float = 0.95) -> None:
        """One-trajectory REINFORCE step."""
        rewards = np.array([r for _, _, r in traj], dtype=float)
        # discounted returns
        G = np.zeros_like(rewards)
        running = 0.0
        for i in range(len(rewards) - 1, -1, -1):
            running = rewards[i] + gamma * running
            G[i] = running
        if G.std() > 1e-8:
            G = (G - G.mean()) / (G.std() + 1e-8)
        for (obs, act, _), g in zip(traj, G):
            p = self._policy(obs)
            grad = -p
            grad[ACT_VALUES.index(act)] += 1.0
            self.logits[_idx(obs)] += self.lr * g * grad

    def imitate(self, supervised: list[tuple[int, int]], weight: float = 1.0) -> None:
        """Cross-entropy update toward (obs, expert_action) pairs.

        This is the side-channel signal that Tape provides: the trader took
        action X under observation Y. A real RL pipeline would mix this with
        environment reward; the demo uses pure imitation for the second pass.
        """
        for obs, act in supervised:
            p = self._policy(obs)
            grad = -p
            grad[ACT_VALUES.index(act)] += 1.0
            self.logits[_idx(obs)] += self.lr * weight * grad
