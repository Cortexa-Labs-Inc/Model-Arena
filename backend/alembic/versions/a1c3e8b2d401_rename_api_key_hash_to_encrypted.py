"""rename api_key_hash to api_key_encrypted

Revision ID: a1c3e8b2d401
Revises: 94b9f9fedfc5
Create Date: 2026-03-29 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op

revision: str = "a1c3e8b2d401"
down_revision: Union[str, None] = "94b9f9fedfc5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("model_submissions", "api_key_hash", new_column_name="api_key_encrypted")


def downgrade() -> None:
    op.alter_column("model_submissions", "api_key_encrypted", new_column_name="api_key_hash")
