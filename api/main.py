"""
api/main.py
-----------
FastAPI inference endpoint for Hospital Bed Allocation RL agent.
"""

import os
import sys
import numpy as np
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# Allow imports from project root
sys.path.insert(0, str(Path(__file__).parent.parent))

from agent.q_agent import QAgent, discretize_state
from api.schemas import PredictRequest, PredictResponse

# =========================================================
# APP SETUP
# =========================================================

app = FastAPI(
    title="Hospital Bed Allocation API",
    description="RL-powered bed allocation using Q-Learning",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================================================
# ACTION METADATA
# =========================================================

ACTION_LABELS = {
    0: "REJECT",
    1: "ICU",
    2: "GENERAL"
}

ACTION_COLORS = {
    0: "red",
    1: "orange",
    2: "green"
}

ACTION_DESCRIPTIONS = {
    0: "Patient rejected — hospital at full capacity",
    1: "Patient allocated to ICU bed",
    2: "Patient allocated to General Ward bed",
}

# =========================================================
# MODEL CONFIG
# =========================================================

N_ICU_BEDS = int(os.getenv("N_ICU_BEDS", "10"))
N_GENERAL_BEDS = int(os.getenv("N_GENERAL_BEDS", "20"))
MAX_QUEUE = int(os.getenv("MAX_QUEUE", "10"))

MODEL_PATH = os.getenv("MODEL_PATH", "models/q_agent.pkl")

# =========================================================
# LOAD AGENT
# =========================================================

agent: QAgent = None

@app.on_event("startup")
def load_model():
    global agent

    if not Path(MODEL_PATH).exists():
        print(f"[WARNING] Model not found at {MODEL_PATH}")
        return

    agent = QAgent.load(MODEL_PATH)

    print(f"[API] Model loaded. Q-table size: {len(agent.q_table)} states")

# =========================================================
# BUILD STATE VECTOR
# =========================================================

def build_state(req: "PredictRequest") -> np.ndarray:

    icu_occ = float(np.clip(req.icu_occupied / N_ICU_BEDS, 0.0, 1.0))
    gen_occ = float(np.clip(req.general_occupied / N_GENERAL_BEDS, 0.0, 1.0))

    severity_map = {
        "low": 0.0,
        "medium": 0.5,
        "high": 1.0
    }

    if isinstance(req.patient_severity, str):
        sev = severity_map.get(req.patient_severity.lower(), 0.5)
    else:
        sev = float(np.clip(req.patient_severity, 0.0, 1.0))

    icu_free = float(req.icu_occupied < N_ICU_BEDS)
    gen_free = float(req.general_occupied < N_GENERAL_BEDS)

    queue_pressure = float(
        np.clip(req.queue_length / MAX_QUEUE, 0.0, 1.0)
    )

    return np.array(
        [
            icu_occ,
            gen_occ,
            sev,
            icu_free,
            gen_free,
            queue_pressure,
        ],
        dtype=np.float32,
    )

# =========================================================
# ROOT
# =========================================================

@app.get("/")
def root():
    return {
        "service": "Hospital Bed Allocation RL API",
        "version": "2.0.0",
        "model_loaded": agent is not None,
    }

# =========================================================
# HEALTH
# =========================================================

@app.get("/health")
def health():
    return {
        "status": "healthy" if agent is not None else "degraded",
        "model_path": MODEL_PATH,
        "model_loaded": agent is not None,
        "q_table_states": len(agent.q_table) if agent else 0,
    }

# =========================================================
# MAIN PREDICTION ENDPOINT
# =========================================================

# IMPORTANT:
# Frontend is calling /allocate
# so backend MUST expose /allocate

@app.post("/allocate", response_model=PredictResponse)
def allocate(req: PredictRequest):

    if agent is None:
        raise HTTPException(
            status_code=503,
            detail="Model not loaded. Run training first."
        )

    # Build state
    obs = build_state(req)

    # Convert to discrete state
    discrete_state = discretize_state(obs)

    # Get Q values
    q_values = agent.get_q_values(obs)

    # Select best action
    action = int(np.argmax(q_values))

    # Softmax confidence
    q_shifted = q_values - np.max(q_values)

    exp_q = np.exp(q_shifted)

    softmax = exp_q / exp_q.sum()

    confidence = float(softmax[action])

    # Debug logs
    print("\n============================")
    print(f"OBS: {obs.tolist()}")
    print(f"DISCRETE STATE: {discrete_state}")
    print(f"Q VALUES: {q_values.tolist()}")
    print(f"ACTION: {action}")
    print("============================\n")

    return PredictResponse(
        action=action,
        action_label=ACTION_LABELS[action],
        action_color=ACTION_COLORS[action],
        action_description=ACTION_DESCRIPTIONS[action],

        q_values={
            "reject": round(float(q_values[0]), 4),
            "icu": round(float(q_values[1]), 4),
            "general": round(float(q_values[2]), 4),
        },

        confidence=round(confidence, 4),

        softmax_probs={
            "reject": round(float(softmax[0]), 4),
            "icu": round(float(softmax[1]), 4),
            "general": round(float(softmax[2]), 4),
        },

        state_vector=obs.tolist(),

        discrete_state=list(discrete_state),

        state_seen_in_training=discrete_state in agent.q_table,
    )

# =========================================================
# MODEL INFO
# =========================================================

@app.get("/model-info")
def model_info():

    if agent is None:
        raise HTTPException(
            status_code=503,
            detail="Model not loaded"
        )

    return {
        "q_table_size": len(agent.q_table),
        "training_steps": agent.training_steps,
        "epsilon": round(agent.epsilon, 4),
        "n_episodes": len(agent.episode_rewards),
    }