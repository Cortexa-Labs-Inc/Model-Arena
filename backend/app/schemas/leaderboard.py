import uuid
from datetime import datetime

from pydantic import BaseModel


class LeaderboardEntryOut(BaseModel):
    rank: int
    model_id: uuid.UUID
    model_name: str
    model_type: str
    organization: str | None
    overall_score: float
    ml_robustness_score: float | None
    llm_robustness_score: float | None
    attacks_survived: int
    attacks_tested: int
    score_breakdown: dict
    last_computed_at: datetime

    model_config = {"from_attributes": True}


class PlatformStats(BaseModel):
    total_models: int
    total_attacks: int
    total_evaluations: int
    total_contributors: int
