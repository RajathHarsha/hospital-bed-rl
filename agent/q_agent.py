import numpy as np
import pickle

class QAgent:
    """
    Tabular Q-learning agent.
    Works well when the state space is small enough to fit in a table.

    Key concepts:
      - Q-table: a dictionary mapping (state, action) → expected cumulative reward
      - Epsilon-greedy: explore random actions with probability epsilon,
        exploit best known action with probability (1 - epsilon)
      - Learning rate (alpha): how fast we update Q-values
      - Discount factor (gamma): how much we value future rewards vs immediate
    """

    def __init__(self, action_size, learning_rate=0.1, gamma=0.95,
                 epsilon=1.0, epsilon_min=0.01, epsilon_decay=0.995):
        self.action_size = action_size
        self.alpha = learning_rate
        self.gamma = gamma
        self.epsilon = epsilon
        self.epsilon_min = epsilon_min
        self.epsilon_decay = epsilon_decay
        self.q_table = {}

    def _state_key(self, state):
        """Convert numpy array to a hashable tuple for use as dict key."""
        return tuple(state)

    def get_q_values(self, state):
        key = self._state_key(state)
        if key not in self.q_table:
            # Initialize unseen states with zeros
            self.q_table[key] = np.zeros(self.action_size)
        return self.q_table[key]

    def choose_action(self, state):
        """
        Epsilon-greedy policy:
        - With probability epsilon → random action (explore)
        - Otherwise → action with highest Q-value (exploit)
        """
        if np.random.random() < self.epsilon:
            return np.random.randint(self.action_size)
        return int(np.argmax(self.get_q_values(state)))

    def update(self, state, action, reward, next_state, done):
        """
        Q-learning update rule:
        Q(s,a) ← Q(s,a) + α * [r + γ * max Q(s',a') - Q(s,a)]
                                 └──────────────────────────┘
                                   TD error (temporal difference)
        """
        current_q = self.get_q_values(state)[action]

        if done:
            target = reward
        else:
            target = reward + self.gamma * np.max(self.get_q_values(next_state))

        # Update in place
        self.q_table[self._state_key(state)][action] += (
            self.alpha * (target - current_q)
        )

        # Decay epsilon after each update
        if self.epsilon > self.epsilon_min:
            self.epsilon *= self.epsilon_decay

    def save(self, path):
        with open(path, "wb") as f:
            pickle.dump({
                "q_table": self.q_table,
                "epsilon": self.epsilon
            }, f)
        print(f"Agent saved to {path}")

    def load(self, path):
        with open(path, "rb") as f:
            data = pickle.load(f)
        self.q_table = data["q_table"]
        self.epsilon = data["epsilon"]
        print(f"Agent loaded from {path}")