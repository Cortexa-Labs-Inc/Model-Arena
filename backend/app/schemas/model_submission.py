import re
import uuid
from datetime import datetime

from pydantic import BaseModel, field_validator, model_validator

_VALID_MODEL_TYPES = {"image_classifier", "text_classifier", "llm_api", "object_detector", "other"}
_VALID_FRAMEWORKS = {"pytorch", "tensorflow", "sklearn", "api_endpoint", "onnx", "other"}

_MAX_NAME = 120
_MAX_DESC = 2000
_MAX_SCHEMA_KEYS = 64
_MAX_METADATA_KEYS = 32


def _sanitize(v: str) -> str:
    v = v.strip()
    v = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "", v)
    return v


class ModelSubmitRequest(BaseModel):
    name: str
    description: str | None = None
    model_type: str
    framework: str
    input_schema: dict
    output_schema: dict
    api_endpoint: str | None = None
    metadata: dict = {}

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

    @field_validator("model_type")
    @classmethod
    def validate_model_type(cls, v: str) -> str:
        if v not in _VALID_MODEL_TYPES:
            raise ValueError(f"model_type must be one of: {', '.join(sorted(_VALID_MODEL_TYPES))}")
        return v

    @field_validator("framework")
    @classmethod
    def validate_framework(cls, v: str) -> str:
        if v not in _VALID_FRAMEWORKS:
            raise ValueError(f"framework must be one of: {', '.join(sorted(_VALID_FRAMEWORKS))}")
        return v

    @field_validator("input_schema", "output_schema")
    @classmethod
    def validate_schema_size(cls, v: dict) -> dict:
        if len(v) > _MAX_SCHEMA_KEYS:
            raise ValueError(f"Schema must have at most {_MAX_SCHEMA_KEYS} top-level keys")
        return v

    @field_validator("metadata")
    @classmethod
    def validate_metadata(cls, v: dict) -> dict:
        if len(v) > _MAX_METADATA_KEYS:
            raise ValueError(f"metadata must have at most {_MAX_METADATA_KEYS} keys")
        return v

    @model_validator(mode="after")
    def validate_api_or_file(self) -> "ModelSubmitRequest":
        if self.framework == "api_endpoint" and not self.api_endpoint:
            raise ValueError("api_endpoint is required when framework is 'api_endpoint'")
        return self


class ModelOut(BaseModel):
    id: uuid.UUID
    submitter_id: uuid.UUID
    name: str
    description: str | None
    model_type: str
    framework: str
    input_schema: dict
    output_schema: dict
    metadata_: dict
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ModelSummary(BaseModel):
    id: uuid.UUID
    name: str
    model_type: str
    framework: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class EvaluateRequest(BaseModel):
    attack_ids: list[uuid.UUID]
    parameters: dict = {}

    @field_validator("attack_ids")
    @classmethod
    def validate_attack_ids(cls, v: list) -> list:
        if len(v) == 0:
            raise ValueError("attack_ids must not be empty")
        if len(v) > 20:
            raise ValueError("Cannot queue more than 20 attacks at once")
        return v

    @field_validator("parameters")
    @classmethod
    def validate_parameters(cls, v: dict) -> dict:
        if len(v) > 32:
            raise ValueError("parameters must have at most 32 keys")
        return v
