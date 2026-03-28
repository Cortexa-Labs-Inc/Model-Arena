import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class EvaluationResult(Base):
    __tablename__ = "evaluation_results"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    evaluation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("evaluations.id"), unique=True, nullable=False
    )
    raw_results: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    robustness_score: Mapped[float] = mapped_column(Numeric(5, 4), nullable=False)
    clean_accuracy: Mapped[float | None] = mapped_column(Numeric(5, 4), nullable=True)
    attack_success_rate: Mapped[float] = mapped_column(Numeric(5, 4), nullable=False)
    perturbation_budget: Mapped[float | None] = mapped_column(Numeric, nullable=True)
    sample_count: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    evaluation = relationship("Evaluation", back_populates="result")
