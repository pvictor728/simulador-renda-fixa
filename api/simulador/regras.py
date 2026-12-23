"""Impostos e taxas, com a data em que cada regra passou a valer."""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal


@dataclass(frozen=True)
class FaixaIR:
    ate_dias: int | None
    aliquota: Decimal


@dataclass(frozen=True)
class RegraIR:
    desde: date
    faixas: tuple[FaixaIR, ...]


def _unica(aliquota: str) -> tuple[FaixaIR, ...]:
    return (FaixaIR(None, Decimal(aliquota)),)


# Lei 11.033/2004, art. 1º
IR_REGRESSIVO = (
    RegraIR(
        desde=date(2005, 1, 1),
        faixas=(
            FaixaIR(180, Decimal("0.225")),
            FaixaIR(360, Decimal("0.20")),
            FaixaIR(720, Decimal("0.175")),
            FaixaIR(None, Decimal("0.15")),
        ),
    ),
)

# Lei 15.588/2026, arts. 36 e 38: vale a data de emissão de cada título.
IR_LCI_LCA = (
    RegraIR(desde=date(2005, 1, 1), faixas=_unica("0")),
    RegraIR(desde=date(2027, 1, 1), faixas=_unica("0.05")),
)

# Resoluções CMN 4.410/2015 e 5.006/2022, com a redação da 5.215/2025
LCI_LCA_PRAZO_MINIMO_MESES = 6

ISENTO = (RegraIR(desde=date.min, faixas=_unica("0")),)

# Decreto 6.306/2007, anexo: % do rendimento, do 1º ao 29º dia.
IOF = tuple(
    Decimal(p) / 100
    for p in (
        *(96, 93, 90, 86, 83, 80, 76, 73, 70, 66),
        *(63, 60, 56, 53, 50, 46, 43, 40, 36, 33),
        *(30, 26, 23, 20, 16, 13, 10, 6, 3),
    )
)

# Tarifas da B3 para o Tesouro Direto
CUSTODIA_AO_ANO = Decimal("0.002")
CUSTODIA_ISENCAO_SELIC = Decimal(10_000)

# Lei 8.177/1991, art. 12
POUPANCA_LIMITE_SELIC = Decimal("0.085")
POUPANCA_PARTE_DA_SELIC = Decimal("0.70")
POUPANCA_FIXO_AO_MES = Decimal("0.005")


def aliquota_ir(regras: tuple[RegraIR, ...], aplicacao: date, dias: int) -> Decimal:
    regra = max((r for r in regras if r.desde <= aplicacao), key=lambda r: r.desde)
    return next(f.aliquota for f in regra.faixas if f.ate_dias is None or dias <= f.ate_dias)


def aliquota_iof(dias: int) -> Decimal:
    if dias < 1:
        return Decimal(1)
    return IOF[dias - 1] if dias <= len(IOF) else Decimal(0)
