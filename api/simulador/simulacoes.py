import datetime
from datetime import date, timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from simulador import calculo, regras
from simulador.banco import obter_sessao
from simulador.config import hoje
from simulador.modelos import TituloTesouro, Valor

AVISO = "Simulação com taxas de hoje mantidas constantes. Não é recomendação de investimento."
OBSERVACOES = [
    "Os aportes entram no começo de cada mês, o primeiro junto com o valor inicial.",
    "Cada mês conta como 21 dias úteis.",
    "Títulos do Tesouro rendem a taxa contratada até o fim, sem variação de preço no caminho.",
    "A taxa da B3 não é descontada da base do imposto.",
]

router = APIRouter(tags=["simulações"])

Percentual = Annotated[Decimal, Field(ge=1, le=200, decimal_places=2)]


class Pedido(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "valor_inicial": 5000,
                    "aporte_mensal": 300,
                    "prazo_meses": 24,
                    "percentual_cdi_cdb": 100,
                    "percentual_cdi_lci_lca": 90,
                }
            ]
        },
    )

    valor_inicial: Decimal = Field(ge=0, le=10_000_000, decimal_places=2)
    aporte_mensal: Decimal = Field(default=Decimal(0), ge=0, le=1_000_000, decimal_places=2)
    prazo_meses: int = Field(ge=1, le=360)
    data_inicio: datetime.date | None = Field(default=None, description="Hoje, se não informada")
    percentual_cdi_cdb: Percentual = Decimal(100)
    percentual_cdi_lci_lca: Percentual = Decimal(90)

    @model_validator(mode="after")
    def exigir_algum_valor(self) -> Pedido:
        if not self.valor_inicial and not self.aporte_mensal:
            raise ValueError("Informe o valor inicial ou o aporte mensal")
        return self


class Premissa(BaseModel):
    nome: str
    valor: Decimal
    unidade: str
    data: datetime.date


class TituloResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tipo: str
    vencimento: datetime.date
    data_base: datetime.date
    taxa_compra: Decimal
    preco_compra: Decimal


class PosicaoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    mes: int
    data: datetime.date
    investido: Decimal
    bruto: Decimal
    liquido: Decimal


class ProdutoResposta(BaseModel):
    codigo: str
    nome: str
    investido: Decimal
    bruto: Decimal
    iof: Decimal
    ir: Decimal
    custodia: Decimal
    liquido: Decimal
    rendimento_liquido: Decimal
    avisos: list[str]
    evolucao: list[PosicaoResposta]


class SimulacaoResposta(BaseModel):
    aviso: str
    inicio: datetime.date
    fim: datetime.date
    produtos: list[ProdutoResposta]
    premissas: list[Premissa]
    titulos_usados: list[TituloResposta]
    observacoes: list[str]


Sessao = Annotated[Session, Depends(obter_sessao)]
Hoje = Annotated[date, Depends(hoje)]


@router.get("/tesouro/titulos", tags=["tesouro"])
def listar_titulos(sessao: Sessao, hoje: Hoje, tipo: str | None = None) -> list[TituloResposta]:
    """Títulos ainda não vencidos, com a taxa e o preço de compra mais recentes."""
    consulta = select(TituloTesouro).where(TituloTesouro.vencimento > hoje)
    if tipo:
        consulta = consulta.where(TituloTesouro.tipo == tipo)
    return sessao.scalars(consulta.order_by(TituloTesouro.tipo, TituloTesouro.vencimento)).all()


@router.post("/simulacoes")
def simular(pedido: Pedido, sessao: Sessao, hoje: Hoje) -> SimulacaoResposta:
    """Compara os investimentos, do maior para o menor valor líquido."""
    inicio = pedido.data_inicio or hoje
    if not hoje <= inicio <= hoje + timedelta(days=365):
        raise HTTPException(422, "A data de início deve estar entre hoje e daqui a um ano")
    plano = calculo.Plano(pedido.valor_inicial, pedido.aporte_mensal, pedido.prazo_meses, inicio)
    fim = calculo.somar_meses(inicio, pedido.prazo_meses)

    selic, selic_efetiva, cdi = (_ultimo(sessao, c) for c in ("selic", "selic_efetiva", "cdi"))
    ipca, tr = ipca_12_meses(sessao), _tr_media(sessao)
    titulos = [
        _titulo_para(sessao, tipo, fim)
        for tipo in ("Tesouro Selic", "Tesouro Prefixado", "Tesouro IPCA+")
    ]
    if None in (selic, selic_efetiva, cdi, ipca, tr, *titulos):
        raise HTTPException(503, "Ainda não há dados suficientes. Rode a coleta.")
    titulo_selic, titulo_prefixado, titulo_ipca = titulos

    produtos = [
        calculo.poupanca(selic.valor / 100, tr.valor / 100),
        calculo.cdb(cdi.valor / 100, pedido.percentual_cdi_cdb / 100),
        calculo.lci_lca(cdi.valor / 100, pedido.percentual_cdi_lci_lca / 100),
        calculo.tesouro_selic(selic_efetiva.valor / 100, titulo_selic.taxa_compra / 100),
        calculo.tesouro_prefixado(titulo_prefixado.taxa_compra / 100),
        calculo.tesouro_ipca(ipca.valor / 100, titulo_ipca.taxa_compra / 100),
    ]
    respostas = [_montar(produto, plano) for produto in produtos]
    return SimulacaoResposta(
        aviso=AVISO,
        inicio=inicio,
        fim=fim,
        produtos=sorted(respostas, key=lambda r: r.liquido, reverse=True),
        premissas=[
            Premissa(nome="Meta da Selic", unidade="% ao ano", **selic._mapping),
            Premissa(nome="Selic efetiva", unidade="% ao ano", **selic_efetiva._mapping),
            Premissa(nome="CDI", unidade="% ao ano", **cdi._mapping),
            ipca,
            tr,
        ],
        titulos_usados=titulos,
        observacoes=OBSERVACOES,
    )


def _montar(produto: calculo.Produto, plano: calculo.Plano) -> ProdutoResposta:
    evolucao = calculo.simular(produto, plano)
    fim = evolucao[-1]
    return ProdutoResposta(
        codigo=produto.codigo,
        nome=produto.nome,
        investido=fim.investido,
        bruto=fim.bruto,
        iof=fim.iof,
        ir=fim.ir,
        custodia=fim.custodia,
        liquido=fim.liquido,
        rendimento_liquido=fim.rendimento_liquido,
        avisos=_avisos_lci_lca(plano) if produto.codigo == "lci_lca" else [],
        evolucao=evolucao,
    )


def _avisos_lci_lca(plano: calculo.Plano) -> list[str]:
    minimo = regras.LCI_LCA_PRAZO_MINIMO_MESES
    if plano.meses < minimo:
        return [f"LCI e LCA não podem ser sacadas antes de {minimo} meses."]
    if plano.aporte_mensal:
        return [
            f"os {minimo - 1} últimos depósitos ainda não poderiam ser sacados, "
            f"porque LCI e LCA exigem {minimo} meses."
        ]
    return []


def _ultimo(sessao: Session, codigo: str):
    return sessao.execute(
        select(Valor.data, Valor.valor)
        .where(Valor.indicador_codigo == codigo)
        .order_by(Valor.data.desc())
        .limit(1)
    ).one_or_none()


def ipca_12_meses(sessao: Session) -> Premissa | None:
    meses = sessao.scalars(
        select(Valor).where(Valor.indicador_codigo == "ipca").order_by(Valor.data.desc()).limit(12)
    ).all()
    if len(meses) < 12 or calculo.somar_meses(meses[-1].data, 11) != meses[0].data:
        return None
    return Premissa(
        nome="IPCA em 12 meses",
        valor=calculo.centavos(calculo.acumular(m.valor / 100 for m in meses) * 100),
        unidade="% ao ano",
        data=meses[0].data,
    )


def _tr_media(sessao: Session) -> Premissa | None:
    """Média de 30 dias, porque a TR muda conforme os dias úteis de cada período."""
    ultima = select(func.max(Valor.data)).where(Valor.indicador_codigo == "tr").scalar_subquery()
    data, media = sessao.execute(
        select(func.max(Valor.data), func.avg(Valor.valor)).where(
            Valor.indicador_codigo == "tr", Valor.data > ultima - 30
        )
    ).one()
    if data is None:
        return None
    return Premissa(
        nome="TR, média de 30 dias",
        valor=media.quantize(Decimal("0.0001")),
        unidade="% ao mês",
        data=data,
    )


def _titulo_para(sessao: Session, tipo: str, fim: date) -> TituloTesouro | None:
    """O que vence logo depois do prazo. Se nenhum alcança, o de vencimento mais longo."""
    do_tipo = select(TituloTesouro).where(TituloTesouro.tipo == tipo)
    alcanca = do_tipo.where(TituloTesouro.vencimento >= fim).order_by(TituloTesouro.vencimento)
    mais_longo = do_tipo.order_by(TituloTesouro.vencimento.desc())
    return sessao.scalar(alcanca.limit(1)) or sessao.scalar(mais_longo.limit(1))
