import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class LeaderboardEntry(Base):
    __tablename__ = "leaderboard_entries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("model_submissions.id"), unique=True, nullable=False
    )
    overall_score: Mapped[float] = mapped_column(Numeric(5, 4), nullable=False, index=True)
    rank: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    ml_robustness_score: Mapped[float | None] = mapped_column(Numeric(5, 4), nullable=True)
    llm_robustness_score: Mapped[float | None] = mapped_column(Numeric(5, 4), nullable=True)
    attacks_survived: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    attacks_tested: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    score_breakdown: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    last_computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    model = relationship("ModelSubmission", back_populates="leaderboard_entry")
