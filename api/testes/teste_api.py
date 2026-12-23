from datetime import date
from decimal import Decimal

import pytest
from alembic import command
from alembic.config import Config as ConfigAlembic
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from simulador.api import app
from simulador.banco import obter_sessao
from simulador.modelos import Valor


@pytest.fixture
def valores(sessao):
    def salvar(codigo, itens):
        for data, valor in itens.items():
            sessao.add(
                Valor(indicador_codigo=codigo, data=date.fromisoformat(data), valor=Decimal(valor))
            )
        sessao.commit()

    return salvar


def teste_modelos_iguais_as_migrations():
    command.check(ConfigAlembic("alembic.ini"))


def teste_lista_indicadores(api):
    resposta = api.get("/indicadores")

    assert resposta.status_code == 200
    assert [i["codigo"] for i in resposta.json()] == [
        "cdi",
        "cdi_diario",
        "dolar",
        "ipca",
        "poupanca",
        "selic",
        "selic_efetiva",
        "tr",
    ]


def teste_filtra_valores_por_periodo(api, valores):
    valores("dolar", {"2026-12-18": "5.6010", "2026-12-21": "5.6512", "2026-12-22": "5.6635"})

    def datas(**parametros):
        resposta = api.get("/indicadores/dolar/valores", params=parametros)
        assert resposta.status_code == 200
        return [v["data"] for v in resposta.json()]

    assert datas() == ["2026-12-22", "2026-12-21", "2026-12-18"]
    assert datas(inicio="2026-12-18", fim="2026-12-21") == ["2026-12-21", "2026-12-18"]
    assert datas(limite=1) == ["2026-12-22"]
    assert datas(inicio="2027-01-01") == []


def teste_mantem_as_casas_decimais(api, valores):
    valores("dolar", {"2026-12-18": "5.6010"})

    assert api.get("/indicadores/dolar/valores").json() == [
        {"data": "2026-12-18", "valor": "5.6010"}
    ]


@pytest.mark.parametrize(
    "parametros",
    [
        {"inicio": "2026-12-22", "fim": "2026-12-01"},
        {"inicio": "22/12/2026"},
        {"limite": 0},
        {"limite": 5001},
    ],
)
def teste_recusa_parametros_invalidos(api, parametros):
    assert api.get("/indicadores/dolar/valores", params=parametros).status_code == 422


def teste_indicador_desconhecido(api):
    assert api.get("/indicadores/euro/valores").status_code == 404


def teste_ultimo_valor_de_cada_indicador(api, sessao, valores):
    assert api.get("/indicadores/ultimos").json() == []

    valores("dolar", {"2026-12-21": "5.6512", "2026-12-22": "5.6635"})
    valores("ipca", {"2026-10-01": "0.20", "2026-11-01": "0.36"})

    ultimos = api.get("/indicadores/ultimos").json()
    assert [(u["codigo"], u["data"], u["valor"]) for u in ultimos] == [
        ("dolar", "2026-12-22", "5.6635"),
        ("ipca", "2026-11-01", "0.36"),
    ]


def teste_saude(api):
    assert api.get("/saude").json() == {"status": "ok"}

    fora = create_engine(
        "postgresql+psycopg://x@127.0.0.1:1/x", connect_args={"connect_timeout": 1}
    )
    app.dependency_overrides[obter_sessao] = lambda: Session(fora)
    try:
        assert api.get("/saude").status_code == 503
    finally:
        app.dependency_overrides.clear()
