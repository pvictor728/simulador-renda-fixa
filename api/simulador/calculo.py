"""Cálculo dos investimentos. Taxas em fração: 0.1375 é 13,75%."""

from calendar import monthrange
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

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
    ir: tuple[RegraIR, ...]
    iof: bool = False
    # Valor livre da custódia da B3; None quando não há custódia.
    custodia_isencao: Decimal | None = None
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
    aportes = [plano.valor_inicial + plano.aporte_mensal]
    aportes += [plano.aporte_mensal] * (plano.meses - 1)
    custodia = Decimal(0)
    posicoes = []

    for mes in range(1, plano.meses + 1):
        resgate = datas[mes]
        bruto = iof = ir = Decimal(0)
        for n, aporte in enumerate(aportes[:mes]):
            if not aporte:
                continue
            aplicacao = datas[n]
            rendendo = meses_completos(aplicacao, resgate) if produto.so_mes_completo else mes - n
            saldo = aporte * fatores[rendendo]
            dias = (resgate - aplicacao).days
            rendimento = saldo - aporte
            iof_do_aporte = rendimento * regras.aliquota_iof(dias) if produto.iof else Decimal(0)
            bruto += saldo
            iof += iof_do_aporte
            ir += (rendimento - iof_do_aporte) * regras.aliquota_ir(produto.ir, aplicacao, dias)
        if produto.custodia_isencao is not None:
            custodia += max(bruto - produto.custodia_isencao, 0) * regras.CUSTODIA_AO_ANO / 12
        posicoes.append(
            Posicao(
                mes=mes,
                data=resgate,
                investido=centavos(sum(aportes[:mes])),
                bruto=centavos(bruto),
                iof=centavos(iof),
                ir=centavos(ir),
                custodia=centavos(custodia),
            )
        )
    return posicoes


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
    return Produto("poupanca", "Poupança", fator, ir=regras.ISENTO, so_mes_completo=True)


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
