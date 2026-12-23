"""Cria indicadores, valores e títulos do Tesouro"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    indicador = op.create_table(
        "indicador",
        sa.Column("codigo", sa.String(), nullable=False),
        sa.Column("nome", sa.String(), nullable=False),
        sa.Column("unidade", sa.String(), nullable=False),
        sa.Column("periodicidade", sa.String(), nullable=False),
        sa.Column("serie_sgs", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("codigo", name="pk_indicador"),
        sa.UniqueConstraint("serie_sgs", name="uq_indicador_serie_sgs"),
    )
    op.create_table(
        "valor",
        sa.Column("indicador_codigo", sa.String(), nullable=False),
        sa.Column("data", sa.Date(), nullable=False),
        sa.Column("valor", sa.Numeric(), nullable=False),
        sa.ForeignKeyConstraint(
            ["indicador_codigo"], ["indicador.codigo"], name="fk_valor_indicador_codigo"
        ),
        sa.PrimaryKeyConstraint("indicador_codigo", "data", name="pk_valor"),
    )
    op.create_table(
        "titulo_tesouro",
        sa.Column("tipo", sa.String(), nullable=False),
        sa.Column("vencimento", sa.Date(), nullable=False),
        sa.Column("data_base", sa.Date(), nullable=False),
        sa.Column("taxa_compra", sa.Numeric(), nullable=False),
        sa.Column("preco_compra", sa.Numeric(), nullable=False),
        sa.PrimaryKeyConstraint("tipo", "vencimento", name="pk_titulo_tesouro"),
    )
    colunas = ("codigo", "nome", "unidade", "periodicidade", "serie_sgs")
    op.bulk_insert(
        indicador,
        [
            dict(zip(colunas, linha, strict=True))
            for linha in (
                ("dolar", "Dólar comercial, venda (PTAX)", "R$", "diária", 1),
                ("selic", "Meta da taxa Selic", "% ao ano", "diária", 432),
                ("selic_efetiva", "Taxa Selic efetiva", "% ao ano", "diária", 1178),
                ("cdi_diario", "CDI ao dia", "% ao dia", "diária", 12),
                ("cdi", "CDI anualizado", "% ao ano", "diária", 4389),
                ("ipca", "Inflação (IPCA)", "% ao mês", "mensal", 433),
                ("tr", "Taxa Referencial (TR)", "% ao mês", "diária", 226),
                ("poupanca", "Rendimento da poupança", "% ao mês", "diária", 195),
            )
        ],
    )


def downgrade() -> None:
    op.drop_table("titulo_tesouro")
    op.drop_table("valor")
    op.drop_table("indicador")
