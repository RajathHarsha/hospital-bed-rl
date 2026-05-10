"""
hospital_env.py
---------------
Custom OpenAI Gymnasium environment for Hospital Bed Allocation.

STATE SPACE (6 features, all normalized 0..1):
  [0] icu_occupancy_rate      - fraction of ICU beds occupied
  [1] general_occupancy_rate  - fraction of general beds occupied
  [2] patient_severity        - 0=low, 0.5=medium, 1.0=high/emergency
  [3] icu_availability        - 1 if ICU bed available, else 0
  [4] general_availability    - 1 if general bed available, else 0
  [5] queue_pressure          - waiting patients / max queue (0..1)

ACTION SPACE (3 discrete actions):
  0 = REJECT    patient (send away)
  1 = ICU       assign to ICU bed
  2 = GENERAL   assign to general ward

REWARD DESIGN:
  Correct allocation of emergency -> ICU:      +15
  Correct allocation of normal -> General:     +8
  Emergency correctly to General (no ICU):     +5  (better than reject)
  Unnecessary ICU for low severity:            -5  (waste expensive resource)
  Reject an emergency patient:                 -20 (critical penalty)
  Reject when beds available:                  -10
  Reject when hospital truly full:             +2  (only valid reject)
  Invalid action (bed type not available):     -8
"""

import gymnasium as gym
import numpy as np
from gymnasium import spaces


class HospitalBedEnv(gym.Env):
    metadata = {"render_modes": ["human"]}

    def __init__(
        self,
        n_icu_beds: int = 10,
        n_general_beds: int = 20,
        max_queue: int = 10,
        max_steps: int = 200,
        seed: int = 42,
    ):
        super().__init__()

        self.n_icu = n_icu_beds
        self.n_general = n_general_beds
        self.max_queue = max_queue
        self.max_steps = max_steps
        self.rng = np.random.default_rng(seed)

        # ── Action space: 0=REJECT, 1=ICU, 2=GENERAL ──────────────────────
        self.action_space = spaces.Discrete(3)

        # ── Observation space: 6 normalized floats in [0, 1] ───────────────
        self.observation_space = spaces.Box(
            low=np.zeros(6, dtype=np.float32),
            high=np.ones(6, dtype=np.float32),
            dtype=np.float32,
        )

        self.reset()

    # ──────────────────────────────────────────────────────────────────────
    def reset(self, seed=None, options=None):
        super().reset(seed=seed)

        # Hospital bed counts
        self.icu_occupied = 0
        self.general_occupied = 0
        self.queue_length = 0
        self.step_count = 0

        # Episode statistics (for info dict)
        self.stats = {
            "correct_icu": 0,
            "correct_general": 0,
            "wrong_allocations": 0,
            "valid_rejects": 0,
            "invalid_rejects": 0,
            "total_reward": 0.0,
        }

        # Generate first patient
        self.current_patient = self._generate_patient()
        obs = self._get_obs()
        return obs, {}

    # ──────────────────────────────────────────────────────────────────────
    def step(self, action: int):
        assert self.action_space.contains(action), f"Invalid action: {action}"

        self.step_count += 1
        reward = self._compute_reward(action)
        self.stats["total_reward"] += reward

        # Apply valid allocations to bed counts
        if action == 1 and self.icu_occupied < self.n_icu:
            self.icu_occupied += 1
        elif action == 2 and self.general_occupied < self.n_general:
            self.general_occupied += 1

        # Simulate random discharges (keeps beds cycling realistically)
        self._simulate_discharges()

        # Generate next patient
        self.current_patient = self._generate_patient()
        obs = self._get_obs()

        terminated = self.step_count >= self.max_steps
        truncated = False
        info = {**self.stats, "step": self.step_count}

        return obs, reward, terminated, truncated, info

    # ──────────────────────────────────────────────────────────────────────
    def _generate_patient(self) -> dict:
        """Generate a random patient with severity and ICU requirement."""
        r = self.rng.random()
        if r < 0.20:                          # 20% critical emergency
            severity = "high"
            severity_val = 1.0
            needs_icu = True
        elif r < 0.45:                         # 25% moderate
            severity = "medium"
            severity_val = 0.5
            needs_icu = False
        else:                                   # 55% standard
            severity = "low"
            severity_val = 0.0
            needs_icu = False

        return {
            "severity": severity,
            "severity_val": severity_val,
            "needs_icu": needs_icu,
        }

    # ──────────────────────────────────────────────────────────────────────
    def _compute_reward(self, action: int) -> float:
        p = self.current_patient
        icu_free = self.icu_occupied < self.n_icu
        gen_free = self.general_occupied < self.n_general
        hospital_full = (not icu_free) and (not gen_free)

        if action == 0:  # REJECT
            if hospital_full:
                reward = +2.0   # valid reject — no space
                self.stats["valid_rejects"] += 1
            elif p["needs_icu"]:
                reward = -20.0  # rejecting an emergency is catastrophic
                self.stats["invalid_rejects"] += 1
            else:
                reward = -10.0  # rejecting when space is available
                self.stats["invalid_rejects"] += 1

        elif action == 1:  # ICU
            if not icu_free:
                reward = -8.0   # tried ICU but no beds
                self.stats["wrong_allocations"] += 1
            elif p["needs_icu"]:
                reward = +15.0  # perfect: emergency in ICU
                self.stats["correct_icu"] += 1
            elif p["severity"] == "medium":
                reward = -3.0   # moderate patient in ICU wastes resource
                self.stats["wrong_allocations"] += 1
            else:
                reward = -5.0   # low severity patient in expensive ICU
                self.stats["wrong_allocations"] += 1

        else:  # action == 2: GENERAL
            if not gen_free:
                reward = -8.0   # tried general but no beds
                self.stats["wrong_allocations"] += 1
            elif p["needs_icu"] and icu_free:
                reward = -12.0  # emergency sent to general when ICU available
                self.stats["wrong_allocations"] += 1
            elif p["needs_icu"] and not icu_free:
                reward = +5.0   # no ICU left — general is the right call
                self.stats["correct_general"] += 1
            else:
                reward = +8.0   # standard/medium patient correctly in general
                self.stats["correct_general"] += 1

        return float(reward)

    # ──────────────────────────────────────────────────────────────────────
    def _simulate_discharges(self):
        """Randomly discharge patients to keep beds cycling."""
        # ~15% chance each step that an ICU patient is discharged
        if self.icu_occupied > 0 and self.rng.random() < 0.15:
            self.icu_occupied -= 1
        # ~20% chance each step that a general patient is discharged
        if self.general_occupied > 0 and self.rng.random() < 0.20:
            self.general_occupied -= 1

    # ──────────────────────────────────────────────────────────────────────
    def _get_obs(self) -> np.ndarray:
        p = self.current_patient
        icu_free = self.icu_occupied < self.n_icu
        gen_free = self.general_occupied < self.n_general

        return np.array(
            [
                self.icu_occupied / self.n_icu,           # [0] ICU occupancy
                self.general_occupied / self.n_general,   # [1] General occupancy
                p["severity_val"],                        # [2] Patient severity
                float(icu_free),                          # [3] ICU available?
                float(gen_free),                          # [4] General available?
                min(self.queue_length / self.max_queue, 1.0),  # [5] Queue pressure
            ],
            dtype=np.float32,
        )

    # ──────────────────────────────────────────────────────────────────────
    def render(self, mode="human"):
        p = self.current_patient
        print(
            f"Step {self.step_count:3d} | "
            f"ICU {self.icu_occupied:2d}/{self.n_icu} | "
            f"Gen {self.general_occupied:2d}/{self.n_general} | "
            f"Patient: {p['severity']:6s} | needs_icu={p['needs_icu']}"
        )

    # ──────────────────────────────────────────────────────────────────────
    def get_state_for_inference(
        self,
        icu_occupied: int,
        general_occupied: int,
        severity_val: float,
        queue_length: int = 0,
    ) -> np.ndarray:
        """
        Helper used by the FastAPI backend to build a state vector
        from raw request parameters — keeps logic in one place.
        """
        icu_free = icu_occupied < self.n_icu
        gen_free = general_occupied < self.n_general

        return np.array(
            [
                icu_occupied / self.n_icu,
                general_occupied / self.n_general,
                float(np.clip(severity_val, 0.0, 1.0)),
                float(icu_free),
                float(gen_free),
                min(queue_length / self.max_queue, 1.0),
            ],
            dtype=np.float32,
        )
