from datetime import date
from decimal import Decimal

from sqlalchemy import select

from simulador.banco import trava
from simulador.coleta import TRAVA, coletar, coletar_indicadores, coletar_titulos
from simulador.fontes import FalhaNaFonte
from simulador.modelos import Coleta, TituloTesouro, Valor
from simulador.tesouro import Titulo

INICIO = date(2026, 12, 1)
HOJE = date(2026, 12, 22)
DOLAR, SELIC, IPCA = 1, 432, 433


class BancoCentralFalso:
    def __init__(self, series):
        self.series = series
        self.pedidos = {}

    def buscar(self, serie, inicio, fim):
        self.pedidos[serie] = (inicio, fim)
        valores = self.series.get(serie, {})
        if isinstance(valores, Exception):
            raise valores
        return [(d, Decimal(v)) for d, v in valores.items() if inicio <= d <= fim]


def salvos(sessao):
    linhas = sessao.execute(select(Valor.indicador_codigo, Valor.data, Valor.valor))
    return {(codigo, data): valor for codigo, data, valor in linhas}


def teste_repetir_a_coleta_nao_duplica(sessao):
    banco_central = BancoCentralFalso(
        {
            DOLAR: {date(2026, 12, 21): "5.6512", date(2026, 12, 22): "5.6635"},
            SELIC: {date(2026, 12, 22): "13.75"},
        }
    )

    assert coletar_indicadores(sessao, banco_central, INICIO, HOJE)
    primeira = salvos(sessao)
    assert coletar_indicadores(sessao, banco_central, INICIO, HOJE)

    assert len(primeira) == 3
    assert primeira["dolar", date(2026, 12, 22)] == Decimal("5.6635")
    assert salvos(sessao) == primeira


def teste_busca_a_partir_da_ultima_data(sessao):
    banco_central = BancoCentralFalso({DOLAR: {date(2026, 12, 18): "5.60"}})
    coletar_indicadores(sessao, banco_central, INICIO, HOJE)
    assert banco_central.pedidos[DOLAR] == (INICIO, HOJE)

    banco_central.series[DOLAR] = {date(2026, 12, 18): "5.61", date(2026, 12, 21): "5.65"}
    coletar_indicadores(sessao, banco_central, INICIO, HOJE)

    assert banco_central.pedidos[DOLAR] == (date(2026, 12, 18), HOJE)
    assert banco_central.pedidos[IPCA] == (INICIO, HOJE)
    assert salvos(sessao) == {
        ("dolar", date(2026, 12, 18)): Decimal("5.61"),
        ("dolar", date(2026, 12, 21)): Decimal("5.65"),
    }


def teste_falha_em_um_indicador_nao_impede_os_outros(sessao):
    banco_central = BancoCentralFalso(
        {
            DOLAR: FalhaNaFonte("fora do ar"),
            SELIC: {date(2026, 12, 22): "13.75"},
        }
    )

    assert not coletar_indicadores(sessao, banco_central, INICIO, HOJE)
    assert list(salvos(sessao)) == [("selic", date(2026, 12, 22))]


class TesouroFalso:
    def __init__(self, *vencimentos):
        self.vencimentos = vencimentos

    def buscar(self, hoje):
        if not self.vencimentos:
            raise FalhaNaFonte("fora do ar")
        return [
            Titulo("Tesouro Selic", vencimento, hoje, Decimal("0.11"), Decimal("20472.31"))
            for vencimento in self.vencimentos
        ]


def teste_titulos_sao_trocados_e_sobrevivem_a_uma_falha(sessao):
    def vencimentos():
        return sorted(sessao.scalars(select(TituloTesouro.vencimento)))

    antigo, atual, novo = date(2027, 3, 1), date(2028, 3, 1), date(2031, 3, 1)

    assert coletar_titulos(sessao, TesouroFalso(antigo, atual), HOJE)
    assert coletar_titulos(sessao, TesouroFalso(atual, novo), HOJE)
    assert vencimentos() == [atual, novo]

    assert not coletar_titulos(sessao, TesouroFalso(), HOJE)
    assert vencimentos() == [atual, novo]


def teste_noite_com_falha_e_recuperada_na_seguinte(sessao):
    def registros():
        return list(sessao.scalars(select(Coleta.sucesso).order_by(Coleta.id)))

    tesouro = TesouroFalso(date(2028, 3, 1))
    dias = {date(2026, 12, d): f"5.{d}" for d in (17, 18, 21, 22)}
    banco_central = BancoCentralFalso({DOLAR: dias})
    assert coletar(banco_central, tesouro, INICIO, date(2026, 12, 17))

    banco_central.series[DOLAR] = FalhaNaFonte("fora do ar")
    assert not coletar(banco_central, tesouro, INICIO, date(2026, 12, 18))
    assert registros() == [True, False]
    assert len(salvos(sessao)) == 1

    banco_central.series[DOLAR] = dias
    assert coletar(banco_central, tesouro, INICIO, HOJE)
    assert registros() == [True, False, True]
    assert sorted(data for _, data in salvos(sessao)) == sorted(dias)


def teste_duas_coletas_ao_mesmo_tempo(sessao):
    banco_central = BancoCentralFalso({DOLAR: {HOJE: "5.66"}})
    tesouro = TesouroFalso(date(2028, 3, 1))

    with trava(TRAVA) as livre:
        assert livre
        assert coletar(banco_central, tesouro, INICIO, HOJE)
        assert banco_central.pedidos == {}

    assert coletar(banco_central, tesouro, INICIO, HOJE)
    assert banco_central.pedidos[DOLAR] == (INICIO, HOJE)
