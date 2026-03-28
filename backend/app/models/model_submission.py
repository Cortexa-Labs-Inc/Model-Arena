import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ModelSubmission(Base):
    __tablename__ = "model_submissions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    submitter_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    model_type: Mapped[str] = mapped_column(
        Enum(
            "image_classifier",
            "text_classifier",
            "llm_api",
            "object_detector",
            "other",
            name="model_type",
        ),
        nullable=False,
    )
    framework: Mapped[str] = mapped_column(
        Enum("pytorch", "tensorflow", "sklearn", "api_endpoint", "onnx", "other", name="model_framework"),
        nullable=False,
    )
    artifact_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    api_endpoint: Mapped[str | None] = mapped_column(String(512), nullable=True)
    api_key_encrypted: Mapped[str | None] = mapped_column(String(512), nullable=True)
    input_schema: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    output_schema: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(
        Enum("pending_review", "active", "rejected", "archived", name="submission_status"),
        default="pending_review",
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    submitter = relationship("User", back_populates="submissions")
    evaluations = relationship("Evaluation", back_populates="model", lazy="select")
    leaderboard_entry = relationship("LeaderboardEntry", back_populates="model", uselist=False)
