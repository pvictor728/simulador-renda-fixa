"""Cria o registro das coletas"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "coleta",
        sa.Column("id", sa.Integer(), sa.Identity(), nullable=False),
        sa.Column("inicio", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fim", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sucesso", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_coleta"),
    )


def downgrade() -> None:
    op.drop_table("coleta")
