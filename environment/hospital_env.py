import gymnasium as gym
from gymnasium import spaces
import numpy as np

class HospitalEnv(gym.Env):
    """
    Custom Gym environment for hospital bed allocation.

    STATE (what the agent sees):
      - ICU beds occupied (int)
      - General beds occupied (int)
      - Waiting patients - emergency (int)
      - Waiting patients - general (int)
      - Current hour of day 0-23 (int)

    ACTION (what the agent decides):
      0 → Reject the next patient (no bed available / not priority)
      1 → Assign to general ward bed
      2 → Assign to ICU bed

    REWARD (feedback signal):
      +10  → Emergency patient gets ICU bed (correct priority)
      +5   → General patient gets general bed (correct allocation)
      -10  → Emergency patient rejected (very bad)
      -5   → ICU bed given to general patient when ICU is scarce (wasteful)
      -3   → Overcrowding (beds exceed capacity)
      +1   → Each patient discharged (bed freed = efficiency)
      -1   → Each time step a patient waits (waiting penalty)
    """

    metadata = {"render_modes": ["human"]}

    def __init__(self, icu_beds=10, general_beds=30, max_wait=20):
        super().__init__()

        # Hospital configuration
        self.icu_capacity = icu_beds
        self.general_capacity = general_beds
        self.max_wait = max_wait          # max patients in the waiting queue
        self.max_steps = 200              # one episode = 200 time steps

        # Action space: 3 discrete actions (reject, general, ICU)
        self.action_space = spaces.Discrete(3)

        # Observation space: 5 integers describing hospital state
        self.observation_space = spaces.Box(
            low=np.array([0, 0, 0, 0, 0]),
            high=np.array([icu_beds, general_beds, max_wait, max_wait, 23]),
            dtype=np.int32
        )

        self.reset()

    def reset(self, seed=None, options=None):
        super().reset(seed=seed)

        self.icu_occupied = 0
        self.general_occupied = 0
        self.waiting_emergency = 0
        self.waiting_general = 0
        self.hour = 0
        self.step_count = 0
        self.total_reward = 0

        return self._get_obs(), {}

    def _get_obs(self):
        return np.array([
            self.icu_occupied,
            self.general_occupied,
            self.waiting_emergency,
            self.waiting_general,
            self.hour
        ], dtype=np.int32)

    def _generate_arrivals(self):
        """
        Simulate patient arrivals.
        Rush hours (8-12, 18-22) bring more patients.
        ~20% of patients are emergencies.
        """
        rush_hour = (8 <= self.hour <= 12) or (18 <= self.hour <= 22)
        arrival_rate = 0.7 if rush_hour else 0.4

        if np.random.random() < arrival_rate:
            if np.random.random() < 0.2:   # 20% chance of emergency
                self.waiting_emergency = min(
                    self.waiting_emergency + 1, self.max_wait
                )
            else:
                self.waiting_general = min(
                    self.waiting_general + 1, self.max_wait
                )

    def _generate_discharges(self):
        """
        Random discharges: ~15% of occupied ICU beds
        and ~10% of general beds free up each step.
        """
        icu_discharged = np.random.binomial(self.icu_occupied, 0.15)
        general_discharged = np.random.binomial(self.general_occupied, 0.10)

        self.icu_occupied = max(0, self.icu_occupied - icu_discharged)
        self.general_occupied = max(0, self.general_occupied - general_discharged)

        return icu_discharged + general_discharged

    def step(self, action):
        """
        Execute one time step.
        action: 0 = reject, 1 = general bed, 2 = ICU bed
        """
        reward = 0
        info = {}
        terminated = False

        # --- Arrivals and discharges happen every step ---
        self._generate_arrivals()
        discharged = self._generate_discharges()
        reward += discharged * 1   # small reward for each bed freed

        # --- Agent takes action ---
        icu_full = self.icu_occupied >= self.icu_capacity
        general_full = self.general_occupied >= self.general_capacity
        has_emergency = self.waiting_emergency > 0
        has_general = self.waiting_general > 0

        if action == 0:  # Reject
            if has_emergency:
                reward -= 10   # Rejecting an emergency is a serious mistake
                info["event"] = "emergency_rejected"
            elif has_general:
                reward -= 1    # Rejecting a general patient is mildly bad
                info["event"] = "general_rejected"

        elif action == 1:  # Assign general bed
            if general_full:
                reward -= 3    # Overcrowding penalty
                info["event"] = "overcrowded_general"
            elif has_emergency and not icu_full:
                # Emergency should go to ICU, not general — poor decision
                reward -= 5
                self.general_occupied += 1
                self.waiting_emergency -= 1
                info["event"] = "emergency_misrouted_to_general"
            elif has_emergency:
                # ICU full, so general is the only option — acceptable
                reward += 2
                self.general_occupied += 1
                self.waiting_emergency -= 1
                info["event"] = "emergency_general_fallback"
            elif has_general:
                reward += 5    # Correct allocation
                self.general_occupied += 1
                self.waiting_general -= 1
                info["event"] = "general_allocated_correctly"

        elif action == 2:  # Assign ICU bed
            if icu_full:
                reward -= 3    # Overcrowding penalty
                info["event"] = "overcrowded_icu"
            elif has_emergency:
                reward += 10   # Best possible outcome: emergency gets ICU
                self.icu_occupied += 1
                self.waiting_emergency -= 1
                info["event"] = "emergency_icu_allocated"
            elif has_general and not icu_full:
                # Wasting ICU on a general patient — slightly penalised
                reward -= 2
                self.icu_occupied += 1
                self.waiting_general -= 1
                info["event"] = "icu_wasted_on_general"

        # --- Waiting penalty (every waiting patient costs -1 per step) ---
        reward -= (self.waiting_emergency * 2 + self.waiting_general * 0.5)

        # --- Advance time ---
        self.hour = (self.hour + 1) % 24
        self.step_count += 1
        self.total_reward += reward

        # Episode ends after max_steps
        terminated = self.step_count >= self.max_steps

        return self._get_obs(), reward, terminated, False, info

    def render(self):
        print(
            f"Hour: {self.hour:02d}:00 | "
            f"ICU: {self.icu_occupied}/{self.icu_capacity} | "
            f"General: {self.general_occupied}/{self.general_capacity} | "
            f"Waiting (Emerg/Gen): {self.waiting_emergency}/{self.waiting_general} | "
            f"Total reward: {self.total_reward:.1f}"
        )