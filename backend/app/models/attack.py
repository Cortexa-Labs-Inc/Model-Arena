import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Attack(Base):
    __tablename__ = "attacks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    contributor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    attack_type: Mapped[str] = mapped_column(
        Enum(
            "gradient_based",
            "black_box",
            "prompt_injection",
            "jailbreak",
            "data_poisoning",
            "other",
            name="attack_type",
        ),
        nullable=False,
    )
    target_model_types: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)
    implementation: Mapped[str] = mapped_column(
        Enum("builtin", "community_script", name="attack_implementation"),
        nullable=False,
        default="builtin",
    )
    script_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    script_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    parameters: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(
        Enum("pending_review", "approved", "rejected", name="attack_status"),
        default="pending_review",
        nullable=False,
    )
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    contributor = relationship("User", back_populates="attacks")
    evaluations = relationship("Evaluation", back_populates="attack", lazy="select")
