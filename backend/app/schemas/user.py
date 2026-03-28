import re
import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator


def _sanitize(v: str) -> str:
    """Strip whitespace and remove null bytes / non-printable control characters."""
    v = v.strip()
    # Remove null bytes and C0/C1 control chars except tab and newline
    v = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "", v)
    return v


class UserRegister(BaseModel):
    email: EmailStr
    username: str
    password: str
    organization: str | None = None

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str) -> str:
        v = _sanitize(v)
        if not v.replace("_", "").replace("-", "").isalnum():
            raise ValueError("Username must be alphanumeric (underscores and hyphens allowed)")
        if len(v) < 3 or len(v) > 64:
            raise ValueError("Username must be 3–64 characters")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if len(v) > 128:
            raise ValueError("Password must be at most 128 characters")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one digit")
        if not re.search(r"[^A-Za-z0-9]", v):
            raise ValueError("Password must contain at least one special character")
        return v

    @field_validator("organization")
    @classmethod
    def validate_organization(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = _sanitize(v)
        if len(v) > 128:
            raise ValueError("Organization name must be at most 128 characters")
        return v or None


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    username: str
    role: str
    organization: str | None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
