import re
import uuid
from datetime import datetime

from pydantic import BaseModel, field_validator

_VALID_ATTACK_TYPES = {"gradient_based", "black_box", "prompt_injection", "jailbreak", "data_poisoning", "other"}
_VALID_MODEL_TYPES = {"image_classifier", "text_classifier", "llm_api", "object_detector", "other"}

_MAX_NAME = 120
_MAX_DESC = 2000


def _sanitize(v: str) -> str:
    v = v.strip()
    v = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "", v)
    return v


class AttackSubmitRequest(BaseModel):
    name: str
    description: str | None = None
    attack_type: str
    target_model_types: list[str]
    parameters: dict = {}

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        v = _sanitize(v)
        if not v:
            raise ValueError("name must not be empty")
        if len(v) > _MAX_NAME:
            raise ValueError(f"name must be at most {_MAX_NAME} characters")
        return v

    @field_validator("description")
    @classmethod
    def validate_description(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = _sanitize(v)
        if len(v) > _MAX_DESC:
            raise ValueError(f"description must be at most {_MAX_DESC} characters")
        return v or None

    @field_validator("attack_type")
    @classmethod
    def validate_attack_type(cls, v: str) -> str:
        if v not in _VALID_ATTACK_TYPES:
            raise ValueError(f"attack_type must be one of: {', '.join(sorted(_VALID_ATTACK_TYPES))}")
        return v

    @field_validator("target_model_types")
    @classmethod
    def validate_target_model_types(cls, v: list[str]) -> list[str]:
        if not v:
            raise ValueError("target_model_types must not be empty")
        invalid = set(v) - _VALID_MODEL_TYPES
        if invalid:
            raise ValueError(f"Invalid model types: {invalid}. Allowed: {', '.join(sorted(_VALID_MODEL_TYPES))}")
        return v

    @field_validator("parameters")
    @classmethod
    def validate_parameters(cls, v: dict) -> dict:
        if len(v) > 32:
            raise ValueError("parameters must have at most 32 keys")
        return v


class AttackOut(BaseModel):
    id: uuid.UUID
    contributor_id: uuid.UUID
    name: str
    slug: str
    description: str | None
    attack_type: str
    target_model_types: list[str]
    implementation: str
    parameters: dict
    status: str
    is_featured: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AttackRejectRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, v: str) -> str:
        v = _sanitize(v)
        if not v:
            raise ValueError("reason must not be empty")
        if len(v) > 1000:
            raise ValueError("reason must be at most 1000 characters")
        return v
