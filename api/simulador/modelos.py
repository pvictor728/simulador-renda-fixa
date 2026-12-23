import datetime
from decimal import Decimal

from sqlalchemy import ForeignKey, MetaData, Numeric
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
