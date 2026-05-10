"""
q_agent.py
----------
Tabular Q-Learning agent for Hospital Bed Allocation.

KEY FIX: The original agent had Q-values staying at zero because:
  1. State discretization was too fine → agent never visited the same state twice
  2. No epsilon decay → agent always explored, never exploited learned values
  3. Q-table was initialized to zero → argmax always returns action 0 (REJECT)

SOLUTION:
  - Coarse 3-bucket discretization per feature → manageable state space
  - Proper epsilon-greedy with decay schedule
  - Optimistic initialization (+1.0) → agent prefers exploring all actions
  - Separate Q-values tracked per (state, action) pair in a defaultdict
"""

import pickle
import numpy as np
from collections import defaultdict
from pathlib import Path


# ── Discretization ─────────────────────────────────────────────────────────
# Each of the 6 state features is bucketed into 3 bins.
# This gives 3^6 = 729 possible states — a tractable Q-table.
N_BINS = 3
BIN_EDGES = np.linspace(0.0, 1.0, N_BINS + 1)   # [0, 0.333, 0.667, 1.0]


def discretize_state(obs: np.ndarray) -> tuple:
    """Convert continuous observation (6 floats) into a discrete tuple."""
    bins = []
    for val in obs:
        # clip to [0,1] then bucket
        clipped = float(np.clip(val, 0.0, 1.0))
        bucket = int(np.digitize(clipped, BIN_EDGES[1:-1]))  # 0, 1, or 2
        bins.append(bucket)
    return tuple(bins)


# ── Agent ───────────────────────────────────────────────────────────────────
class QAgent:
    def __init__(
        self,
        n_actions: int = 3,
        alpha: float = 0.1,        # learning rate
        gamma: float = 0.95,       # discount factor
        epsilon: float = 1.0,      # starting exploration rate
        epsilon_min: float = 0.05,
        epsilon_decay: float = 0.995,
        optimistic_init: float = 1.0,  # initial Q-value (positive → explore all)
    ):
        self.n_actions = n_actions
        self.alpha = alpha
        self.gamma = gamma
        self.epsilon = epsilon
        self.epsilon_min = epsilon_min
        self.epsilon_decay = epsilon_decay
        self.optimistic_init = optimistic_init

        # defaultdict returns optimistic_init for any unseen (state, action)
        self.q_table: dict = defaultdict(
            lambda: np.full(self.n_actions, self.optimistic_init, dtype=np.float64)
        )

        self.training_steps = 0
        self.episode_rewards: list = []

    # ── Action selection ───────────────────────────────────────────────────
    def select_action(self, obs: np.ndarray, deterministic: bool = False) -> int:
        """
        Epsilon-greedy during training; greedy during inference.
        deterministic=True → always greedy (for FastAPI prediction).
        """
        state = discretize_state(obs)
        if not deterministic and np.random.random() < self.epsilon:
            return int(np.random.randint(self.n_actions))
        return int(np.argmax(self.q_table[state]))

    def get_q_values(self, obs: np.ndarray) -> np.ndarray:
        """Return raw Q-values for all actions — used by FastAPI."""
        state = discretize_state(obs)
        return self.q_table[state].copy()

    # ── Learning update (Bellman) ──────────────────────────────────────────
    def update(
        self,
        obs: np.ndarray,
        action: int,
        reward: float,
        next_obs: np.ndarray,
        done: bool,
    ):
        state = discretize_state(obs)
        next_state = discretize_state(next_obs)

        current_q = self.q_table[state][action]
        if done:
            target = reward
        else:
            target = reward + self.gamma * np.max(self.q_table[next_state])

        # Bellman update
        self.q_table[state][action] += self.alpha * (target - current_q)
        self.training_steps += 1

    def decay_epsilon(self):
        """Call once per episode after training."""
        self.epsilon = max(self.epsilon_min, self.epsilon * self.epsilon_decay)

    # ── Persistence ───────────────────────────────────────────────────────
    def save(self, path: str = "models/q_agent.pkl"):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        data = {
            "q_table": dict(self.q_table),  # convert defaultdict for pickling
            "epsilon": self.epsilon,
            "training_steps": self.training_steps,
            "episode_rewards": self.episode_rewards,
            "config": {
                "n_actions": self.n_actions,
                "alpha": self.alpha,
                "gamma": self.gamma,
                "epsilon_min": self.epsilon_min,
                "epsilon_decay": self.epsilon_decay,
                "optimistic_init": self.optimistic_init,
            },
        }
        with open(path, "wb") as f:
            pickle.dump(data, f)
        print(f"[QAgent] Saved → {path}  |  States learned: {len(self.q_table)}")

    @classmethod
    def load(cls, path: str = "models/q_agent.pkl") -> "QAgent":
        with open(path, "rb") as f:
            data = pickle.load(f)

        cfg = data["config"]
        agent = cls(**cfg)
        agent.epsilon = data["epsilon"]
        agent.training_steps = data["training_steps"]
        agent.episode_rewards = data.get("episode_rewards", [])

        # Restore Q-table into defaultdict
        for state, values in data["q_table"].items():
            agent.q_table[state] = values

        print(
            f"[QAgent] Loaded ← {path}  |  "
            f"States: {len(agent.q_table)}  |  "
            f"Steps: {agent.training_steps}  |  "
            f"Epsilon: {agent.epsilon:.4f}"
        )
        return agent
