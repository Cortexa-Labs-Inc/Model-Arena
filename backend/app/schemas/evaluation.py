import uuid
from datetime import datetime

from pydantic import BaseModel


class EvaluationCreate(BaseModel):
    model_id: uuid.UUID
    attack_id: uuid.UUID
    parameters: dict = {}


class EvaluationResultOut(BaseModel):
    id: uuid.UUID
    evaluation_id: uuid.UUID
    robustness_score: float
    clean_accuracy: float | None
    attack_success_rate: float
    perturbation_budget: float | None
    sample_count: int
    raw_results: dict
    notes: str | None
    computed_at: datetime

    model_config = {"from_attributes": True}


class EvaluationOut(BaseModel):
    id: uuid.UUID
    model_id: uuid.UUID
    attack_id: uuid.UUID
    requested_by: uuid.UUID
    parameters: dict
    status: str
    celery_task_id: str | None
    started_at: datetime | None
    completed_at: datetime | None
    error_message: str | None
    created_at: datetime
    result: EvaluationResultOut | None = None

    model_config = {"from_attributes": True}
