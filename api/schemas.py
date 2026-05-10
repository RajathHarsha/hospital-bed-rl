"""
api/schemas.py
--------------
Pydantic request/response models for the prediction endpoint.
"""

from typing import Union
from pydantic import BaseModel, Field, validator


class PredictRequest(BaseModel):
    """
    State the frontend sends to /predict.

    All fields have sensible defaults so the endpoint works
    even if the frontend omits some fields.
    """

    # Hospital occupancy (raw counts, NOT fractions)
    icu_occupied: int = Field(default=0, ge=0, description="Number of ICU beds currently occupied")
    general_occupied: int = Field(default=0, ge=0, description="Number of general beds currently occupied")

    # Patient info
    # Accepts either a string ("low"/"medium"/"high") or a float (0.0–1.0)
    patient_severity: Union[str, float] = Field(
        default="medium",
        description="Patient severity: 'low', 'medium', 'high' OR float 0.0–1.0",
    )

    # Optional extras
    queue_length: int = Field(default=0, ge=0, description="Patients currently in waiting queue")

    @validator("patient_severity")
    def validate_severity(cls, v):
        if isinstance(v, str):
            allowed = {"low", "medium", "high"}
            if v.lower() not in allowed:
                raise ValueError(f"patient_severity string must be one of {allowed}")
            return v.lower()
        if isinstance(v, (int, float)):
            if not (0.0 <= float(v) <= 1.0):
                raise ValueError("patient_severity float must be in [0.0, 1.0]")
            return float(v)
        raise ValueError("patient_severity must be a string or float")

    class Config:
        json_schema_extra = {
            "example": {
                "icu_occupied": 3,
                "general_occupied": 10,
                "patient_severity": "high",
                "queue_length": 2,
            }
        }


class PredictResponse(BaseModel):
    """Full prediction response sent back to the frontend."""

    # Primary result
    action: int = Field(description="Action index: 0=REJECT, 1=ICU, 2=GENERAL")
    action_label: str = Field(description="Human-readable label")
    action_color: str = Field(description="UI color hint: red/orange/green")
    action_description: str = Field(description="Explanation of decision")

    # Q-values (raw)
    q_values: dict = Field(description="Raw Q-values per action")

    # Probabilities
    confidence: float = Field(description="Softmax probability of chosen action")
    softmax_probs: dict = Field(description="Softmax distribution over all actions")

    # Debug info
    state_vector: list = Field(description="6-feature normalized state sent to agent")
    discrete_state: list = Field(description="Discretized state tuple used for Q-lookup")
    state_seen_in_training: bool = Field(description="Was this exact state in the Q-table?")
