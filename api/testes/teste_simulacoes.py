from datetime import date
from decimal import Decimal
from unittest.mock import ANY

import pytest

from simulador.api import app
from simulador.config import hoje
from simulador.modelos import TituloTesouro, Valor

HOJE = date(2026, 12, 22)
PEDIDO = {"valor_inicial": 5000, "aporte_mensal": 300, "prazo_meses": 24}


@pytest.fixture(autouse=True)
def data_fixa():
    app.dependency_overrides[hoje] = lambda: HOJE
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def dados(sessao):
    def valor(codigo, data, numero):
        sessao.add(Valor(indicador_codigo=codigo, data=data, valor=Decimal(numero)))

    def titulo(tipo, vencimento, taxa):
        sessao.add(
            TituloTesouro(
                tipo=tipo,
                vencimento=vencimento,
                data_base=date(2026, 12, 21),
                taxa_compra=Decimal(taxa),
                preco_compra=Decimal("1000"),
            )
        )

    valor("selic", HOJE, "13.75")
    valor("selic_efetiva", HOJE, "13.65")
    valor("cdi", HOJE, "13.65")
    valor("tr", date(2026, 11, 1), "0.9000")
    valor("tr", date(2026, 12, 20), "0.1000")
    valor("tr", date(2026, 12, 21), "0.2000")
    for mes in range(12):
        ano, resto = divmod(2025 * 12 + 11 + mes, 12)
        valor("ipca", date(ano, resto + 1, 1), "0.40")
    titulo("Tesouro Selic", date(2028, 3, 1), "0.04")
    titulo("Tesouro Selic", date(2031, 3, 1), "0.11")
    titulo("Tesouro Prefixado", date(2028, 1, 1), "13.56")
    titulo("Tesouro Prefixado", date(2029, 1, 1), "13.59")
    titulo("Tesouro IPCA+", date(2026, 12, 1), "9.99")
    titulo("Tesouro IPCA+", date(2027, 5, 15), "7.05")
    sessao.commit()


def teste_compara_todos_os_investimentos(api, dados):
    resposta = api.post("/simulacoes", json=PEDIDO)

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert (corpo["inicio"], corpo["fim"]) == ("2026-12-22", "2028-12-22")
    assert "Não é recomendação" in corpo["aviso"]
    assert {p["codigo"] for p in corpo["produtos"]} == {
        "poupanca",
        "cdb",
        "lci_lca",
        "tesouro_selic",
        "tesouro_prefixado",
        "tesouro_ipca",
    }
    liquidos = [Decimal(p["liquido"]) for p in corpo["produtos"]]
    assert liquidos == sorted(liquidos, reverse=True)
    for produto in corpo["produtos"]:
        assert produto["investido"] == "12200.00"
        descontos = sum(Decimal(produto[c]) for c in ("iof", "ir", "custodia"))
        assert Decimal(produto["liquido"]) == Decimal(produto["bruto"]) - descontos
        assert len(produto["evolucao"]) == 24
        assert produto["evolucao"][-1]["liquido"] == produto["liquido"]


def teste_informa_premissas_e_titulos(api, dados):
    corpo = api.post("/simulacoes", json=PEDIDO).json()

    premissas = {p["nome"]: (p["valor"], p["data"]) for p in corpo["premissas"]}
    assert premissas["CDI"] == ("13.65", "2026-12-22")
    assert premissas["TR, média de 30 dias"] == ("0.1500", "2026-12-21")
    # 1,004 ** 12 = 1,0491
    assert premissas["IPCA em 12 meses"] == ("4.91", "2026-11-01")
    # Resgate em 22/12/2028; nenhum IPCA+ vai até lá, então vale o mais longo.
    assert [(t["tipo"], t["vencimento"]) for t in corpo["titulos_usados"]] == [
        ("Tesouro Selic", "2031-03-01"),
        ("Tesouro Prefixado", "2029-01-01"),
        ("Tesouro IPCA+", "2027-05-15"),
    ]


@pytest.mark.parametrize(
    ("mudanca", "aviso"),
    [
        ({"prazo_meses": 5, "aporte_mensal": 0}, "antes de 6 meses."),
        ({"prazo_meses": 6, "aporte_mensal": 0}, None),
        ({"prazo_meses": 6, "aporte_mensal": 100}, "5 últimos depósitos"),
    ],
)
def teste_avisa_do_prazo_minimo_de_lci_e_lca(api, dados, mudanca, aviso):
    produtos = api.post("/simulacoes", json=PEDIDO | mudanca).json()["produtos"]
    avisos = {p["codigo"]: p["avisos"] for p in produtos}

    assert avisos.pop("lci_lca") == ([] if aviso is None else [ANY])
    if aviso:
        assert aviso in next(p for p in produtos if p["codigo"] == "lci_lca")["avisos"][0]
    assert not any(avisos.values())


@pytest.mark.parametrize(
    "mudanca",
    [
        {"valor_inicial": -1},
        {"valor_inicial": 0, "aporte_mensal": 0},
        {"valor_inicial": 10_000_001},
        {"valor_inicial": "100.001"},
        {"prazo_meses": 0},
        {"prazo_meses": 361},
        {"percentual_cdi_cdb": 0},
        {"percentual_cdi_lci_lca": 201},
        {"data_inicio": "2026-12-21"},
        {"data_inicio": "2028-01-01"},
        {"percentual_cdb": 100},
    ],
)
def teste_recusa_pedido_invalido(api, dados, mudanca):
    assert api.post("/simulacoes", json=PEDIDO | mudanca).status_code == 422


def teste_avisa_quando_faltam_dados(api, sessao):
    resposta = api.post("/simulacoes", json=PEDIDO)

    assert resposta.status_code == 503
    assert "coleta" in resposta.json()["detail"]


def teste_ipca_exige_doze_meses_seguidos(api, dados, sessao):
    sessao.delete(sessao.get(Valor, ("ipca", date(2026, 5, 1))))
    sessao.add(Valor(indicador_codigo="ipca", data=date(2025, 11, 1), valor=Decimal("0.40")))
    sessao.commit()

    assert api.post("/simulacoes", json=PEDIDO).status_code == 503


def teste_lista_titulos_a_vencer(api, dados):
    todos = api.get("/tesouro/titulos").json()
    assert len(todos) == 5

    prefixados = api.get("/tesouro/titulos", params={"tipo": "Tesouro Prefixado"}).json()
    assert [t["vencimento"] for t in prefixados] == ["2028-01-01", "2029-01-01"]
