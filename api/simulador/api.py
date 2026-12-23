import datetime
from decimal import Decimal
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from simulador.banco import obter_sessao
from simulador.modelos import Indicador, Valor
from simulador.simulacoes import router

app = FastAPI(
    title="Simulador de renda fixa",
    description="Compara investimentos com dados do Banco Central e do Tesouro Nacional.",
)

app.include_router(router)

Sessao = Annotated[Session, Depends(obter_sessao)]


class IndicadorResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    codigo: str
    nome: str
    unidade: str
    periodicidade: str


class ValorResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    data: datetime.date
    valor: Decimal


class UltimoValorResposta(IndicadorResposta, ValorResposta):
    pass


@app.get("/saude", tags=["saúde"])
def saude(sessao: Sessao) -> dict[str, str]:
    try:
        sessao.execute(text("SELECT 1"))
    except OperationalError as erro:
        raise HTTPException(503, "Banco de dados indisponível") from erro
    return {"status": "ok"}


@app.get("/indicadores", tags=["indicadores"])
def listar_indicadores(sessao: Sessao) -> list[IndicadorResposta]:
    return sessao.scalars(select(Indicador).order_by(Indicador.codigo)).all()


@app.get("/indicadores/ultimos", tags=["indicadores"])
def listar_ultimos_valores(sessao: Sessao) -> list[UltimoValorResposta]:
    consulta = (
        select(
            Indicador.codigo,
            Indicador.nome,
            Indicador.unidade,
            Indicador.periodicidade,
            Valor.data,
            Valor.valor,
        )
        .join(Valor)
        .ext(distinct_on(Indicador.codigo))
        .order_by(Indicador.codigo, Valor.data.desc())
    )
    return sessao.execute(consulta).all()


@app.get("/indicadores/{codigo}/valores", tags=["indicadores"])
def listar_valores(
    codigo: str,
    sessao: Sessao,
    inicio: datetime.date | None = None,
    fim: datetime.date | None = None,
    limite: Annotated[int, Query(ge=1, le=5000)] = 100,
) -> list[ValorResposta]:
    """Do mais recente para o mais antigo."""
    if inicio and fim and inicio > fim:
        raise HTTPException(422, "A data de início não pode ser posterior à data de fim")
    if sessao.get(Indicador, codigo) is None:
        raise HTTPException(404, f"Indicador {codigo} não encontrado")
    consulta = select(Valor).where(Valor.indicador_codigo == codigo)
    if inicio:
        consulta = consulta.where(Valor.data >= inicio)
    if fim:
        consulta = consulta.where(Valor.data <= fim)
    return sessao.scalars(consulta.order_by(Valor.data.desc()).limit(limite)).all()
