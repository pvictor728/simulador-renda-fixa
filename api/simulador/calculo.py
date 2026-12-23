"""Cálculo dos investimentos. Taxas em fração: 0.1375 é 13,75%."""

from bisect import bisect_left
from calendar import monthrange
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from itertools import accumulate, pairwise

from simulador import regras
from simulador.regras import RegraIR

UM = Decimal(1)
DIAS_UTEIS_NO_ANO = 252
DIAS_UTEIS_NO_MES = 21


@dataclass(frozen=True)
class Plano:
    valor_inicial: Decimal
    aporte_mensal: Decimal
    meses: int
    inicio: date


@dataclass(frozen=True)
class Produto:
    codigo: str
    nome: str
    fator_mensal: Decimal
    # Vazio quando é isento.
    ir: tuple[RegraIR, ...]
    iof: bool = False
    # Valor livre da custódia da B3; None quando não há custódia.
    custodia_isencao: Decimal | None = None
    # Só para produtos isentos.
    so_mes_completo: bool = False


@dataclass(frozen=True)
class Posicao:
    """Resultado de resgatar tudo no fim do mês indicado."""

    mes: int
    data: date
    investido: Decimal
    bruto: Decimal
    iof: Decimal
    ir: Decimal
    custodia: Decimal

    @property
    def liquido(self) -> Decimal:
        return self.bruto - self.iof - self.ir - self.custodia

    @property
    def rendimento_liquido(self) -> Decimal:
        return self.liquido - self.investido


def simular(produto: Produto, plano: Plano) -> list[Posicao]:
    """Posição a cada mês. Os aportes entram no começo do mês, a partir do primeiro."""
    datas = [somar_meses(plano.inicio, n) for n in range(plano.meses + 1)]
    fatores = [produto.fator_mensal**n for n in range(plano.meses + 1)]
    # somas[n] é quanto n aportes seguidos de R$ 1 renderam até agora.
    somas = list(accumulate(fator - 1 for fator in fatores))
    investido = plano.valor_inicial
    aportes = custodia = Decimal(0)
    posicoes = []

    for mes in range(1, plano.meses + 1):
        # Quantos meses já renderam o valor inicial e o aporte deste mês.
        do_inicial, do_aporte = mes, 1
        if produto.so_mes_completo:
            do_inicial = meses_completos(datas[0], datas[mes])
            do_aporte = meses_completos(datas[mes - 1], datas[mes])
        inicial = plano.valor_inicial * fatores[do_inicial]
        aportes = aportes * produto.fator_mensal + plano.aporte_mensal * fatores[do_aporte]
        investido += plano.aporte_mensal
        bruto = inicial + aportes

        iof = ir = Decimal(0)
        for inicio, fim in _faixas(produto, datas[:mes], datas[mes]):
            rendimento = plano.aporte_mensal * (somas[mes - inicio] - somas[mes - fim])
            if inicio == 0:
                rendimento += inicial - plano.valor_inicial
            dias = (datas[mes] - datas[inicio]).days
            iof_da_faixa = rendimento * regras.aliquota_iof(dias) if produto.iof else Decimal(0)
            iof += iof_da_faixa
            ir += (rendimento - iof_da_faixa) * regras.aliquota_ir(produto.ir, datas[inicio], dias)

        if produto.custodia_isencao is not None:
            custodia += max(bruto - produto.custodia_isencao, 0) * regras.CUSTODIA_AO_ANO / 12
        posicoes.append(
            Posicao(
                mes=mes,
                data=datas[mes],
                investido=centavos(investido),
                bruto=centavos(bruto),
                iof=centavos(iof),
                ir=centavos(ir),
                custodia=centavos(custodia),
            )
        )
    return posicoes


def _faixas(produto: Produto, aplicacoes: list[date], resgate: date) -> Iterable[tuple[int, int]]:
    """Agrupa os aportes seguidos que pagam as mesmas alíquotas.

    Sem isso, cada mês teria de percorrer todos os aportes anteriores.
    """
    if not produto.ir:
        return []
    cortes = {0, len(aplicacoes)}
    for regra in produto.ir:
        cortes.add(bisect_left(aplicacoes, regra.desde))
        for faixa in regra.faixas:
            if faixa.ate_dias is not None:
                cortes.add(bisect_left(aplicacoes, resgate - timedelta(days=faixa.ate_dias)))
    if produto.iof:
        # Só o último aporte pode ter menos de 30 dias.
        cortes.add(len(aplicacoes) - 1)
    return pairwise(sorted(cortes))


def cdb(cdi: Decimal, percentual: Decimal) -> Produto:
    return Produto("cdb", "CDB", _fator_do_cdi(cdi, percentual), ir=regras.IR_REGRESSIVO, iof=True)


def lci_lca(cdi: Decimal, percentual: Decimal) -> Produto:
    return Produto("lci_lca", "LCI/LCA", _fator_do_cdi(cdi, percentual), ir=regras.IR_LCI_LCA)


def poupanca(meta_selic: Decimal, tr: Decimal) -> Produto:
    if meta_selic > regras.POUPANCA_LIMITE_SELIC:
        adicional = regras.POUPANCA_FIXO_AO_MES
    else:
        adicional = _ao_mes(meta_selic * regras.POUPANCA_PARTE_DA_SELIC) - 1
    fator = (1 + tr) * (1 + adicional)
    return Produto("poupanca", "Poupança", fator, ir=(), so_mes_completo=True)


def tesouro_selic(selic: Decimal, taxa: Decimal) -> Produto:
    return _tesouro(
        "tesouro_selic",
        "Tesouro Selic",
        (1 + selic) * (1 + taxa) - 1,
        regras.CUSTODIA_ISENCAO_SELIC,
    )


def tesouro_prefixado(taxa: Decimal) -> Produto:
    return _tesouro("tesouro_prefixado", "Tesouro Prefixado", taxa)


def tesouro_ipca(ipca: Decimal, taxa: Decimal) -> Produto:
    return _tesouro("tesouro_ipca", "Tesouro IPCA+", (1 + ipca) * (1 + taxa) - 1)


def _tesouro(codigo: str, nome: str, taxa: Decimal, isencao: Decimal = Decimal(0)) -> Produto:
    return Produto(
        codigo, nome, _ao_mes(taxa), regras.IR_REGRESSIVO, iof=True, custodia_isencao=isencao
    )


def _ao_mes(taxa_anual: Decimal) -> Decimal:
    return (1 + taxa_anual) ** (UM / 12)


def _fator_do_cdi(cdi: Decimal, percentual: Decimal) -> Decimal:
    # O percentual incide sobre a taxa de cada dia útil, e não sobre a taxa anual.
    ao_dia = (1 + cdi) ** (UM / DIAS_UTEIS_NO_ANO) - 1
    return (1 + ao_dia * percentual) ** DIAS_UTEIS_NO_MES


def acumular(taxas: Iterable[Decimal]) -> Decimal:
    fator = UM
    for taxa in taxas:
        fator *= 1 + taxa
    return fator - 1


def centavos(valor: Decimal) -> Decimal:
    return Decimal(valor).quantize(Decimal("0.01"), ROUND_HALF_UP)


def somar_meses(data: date, meses: int) -> date:
    ano, mes = divmod(data.year * 12 + data.month - 1 + meses, 12)
    return date(ano, mes + 1, min(data.day, monthrange(ano, mes + 1)[1]))


def meses_completos(deposito: date, resgate: date) -> int:
    """Meses de rendimento da poupança. Depósitos dos dias 29 a 31 contam do dia 1º seguinte."""
    if deposito.day > 28:
        deposito = somar_meses(deposito.replace(day=1), 1)
    meses = (resgate.year - deposito.year) * 12 + resgate.month - deposito.month
    return max(meses - (resgate.day < deposito.day), 0)
