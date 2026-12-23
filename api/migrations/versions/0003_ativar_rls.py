"""Ativa o controle de acesso por linha

O Supabase pode expor o schema public em uma API própria. Sem políticas, só o dono
das tabelas, que é o usuário da aplicação, continua lendo e gravando.
"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

TABELAS = ("indicador", "valor", "titulo_tesouro", "coleta", "alembic_version")


def upgrade() -> None:
    for tabela in TABELAS:
        op.execute(f"ALTER TABLE {tabela} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for tabela in TABELAS:
        op.execute(f"ALTER TABLE {tabela} DISABLE ROW LEVEL SECURITY")
