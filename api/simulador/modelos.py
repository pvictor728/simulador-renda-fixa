import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Identity, MetaData, Numeric
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "pk": "pk_%(table_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
        }
    )


class Indicador(Base):
    __tablename__ = "indicador"

    codigo: Mapped[str] = mapped_column(primary_key=True)
    nome: Mapped[str]
    unidade: Mapped[str]
    periodicidade: Mapped[str]
    serie_sgs: Mapped[int] = mapped_column(unique=True)


class Valor(Base):
    __tablename__ = "valor"

    indicador_codigo: Mapped[str] = mapped_column(ForeignKey("indicador.codigo"), primary_key=True)
    data: Mapped[datetime.date] = mapped_column(primary_key=True)
    # Sem escala fixa: cada série mantém as casas decimais do Banco Central.
    valor: Mapped[Decimal] = mapped_column(Numeric)


class TituloTesouro(Base):
    __tablename__ = "titulo_tesouro"

    tipo: Mapped[str] = mapped_column(primary_key=True)
    vencimento: Mapped[datetime.date] = mapped_column(primary_key=True)
    data_base: Mapped[datetime.date]
    taxa_compra: Mapped[Decimal] = mapped_column(Numeric)
    preco_compra: Mapped[Decimal] = mapped_column(Numeric)


class Coleta(Base):
    __tablename__ = "coleta"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    inicio: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True))
    fim: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True))
    # Falso quando ao menos uma das fontes falhou.
    sucesso: Mapped[bool]
