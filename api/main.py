from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import numpy as np
import sys
import os

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from agent.q_agent import QAgent

app = FastAPI(
    title="Hospital Bed Allocation API",
    description="RL-powered bed allocation using Q-learning",
    version="1.0.0"
)

# Load the trained agent at startup
agent = QAgent(action_size=3)
MODEL_PATH = "models/q_agent.pkl"

try:
    agent.load(MODEL_PATH)
    agent.epsilon = 0.0    # Disable exploration during inference — always exploit
    print("Model loaded successfully.")
except Exception as e:
    print(f"Warning: Could not load model: {e}")


class HospitalState(BaseModel):
    icu_occupied: int
    general_occupied: int
    waiting_emergency: int
    waiting_general: int
    hour: int


class AllocationDecision(BaseModel):
    action: int
    action_label: str
    reasoning: str


ACTION_LABELS = {
    0: "reject",
    1: "assign_general_bed",
    2: "assign_icu_bed"
}

ACTION_REASONS = {
    0: "No suitable bed or patient not high enough priority",
    1: "Patient assigned to general ward",
    2: "Patient assigned to ICU — emergency priority"
}


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_PATH}


@app.post("/allocate", response_model=AllocationDecision)
def allocate(state: HospitalState):
    obs = np.array([
        state.icu_occupied,
        state.general_occupied,
        state.waiting_emergency,
        state.waiting_general,
        state.hour
    ], dtype=np.int32)

    try:
        action = agent.choose_action(obs)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return AllocationDecision(
        action=action,
        action_label=ACTION_LABELS[action],
        reasoning=ACTION_REASONS[action]
    )


@app.get("/")
def root():
    return {
        "message": "Hospital Bed RL API",
        "docs": "/docs",
        "endpoints": ["/health", "/allocate"]
    }