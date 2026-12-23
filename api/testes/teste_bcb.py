from datetime import date
from decimal import Decimal

import httpx
import pytest

from simulador.bcb import BancoCentral
from simulador.fontes import FalhaNaFonte

INICIO = date(2026, 12, 1)
FIM = date(2026, 12, 22)
SEM_VALORES = httpx.Response(
    404, json={"erro": {"statusCode": 404, "detail": "SGSNegocioException: Value(s) not found"}}
)


def cliente(responder, esperas=None):
    http = httpx.Client(transport=httpx.MockTransport(responder))
    return BancoCentral(http, esperar=(esperas if esperas is not None else []).append)


def teste_converte_datas_e_valores():
    def responder(pedido):
        assert pedido.url.path == "/dados/serie/bcdata.sgs.1/dados"
        assert pedido.url.params["dataInicial"] == "01/12/2026"
        assert pedido.url.params["dataFinal"] == "22/12/2026"
        return httpx.Response(200, json=[{"data": "02/12/2026", "valor": "5.5686"}])

    assert cliente(responder).buscar(1, INICIO, FIM) == [(date(2026, 12, 2), Decimal("5.5686"))]


def teste_usa_o_periodo_de_um_mes_quando_a_tr_repete_o_dia():
    itens = [
        {"data": "01/12/2026", "dataFim": "01/01/2027", "valor": "0.1700"},
        {"data": "01/12/2026", "dataFim": "31/12/2026", "valor": "0.1600"},
    ]

    assert cliente(lambda _: httpx.Response(200, json=itens)).buscar(226, INICIO, FIM) == [
        (date(2026, 12, 1), Decimal("0.1700"))
    ]


def teste_periodo_sem_valores_devolve_lista_vazia():
    assert cliente(lambda _: SEM_VALORES).buscar(1, INICIO, FIM) == []


def teste_divide_periodos_maiores_que_dez_anos():
    periodos = []

    def responder(pedido):
        periodos.append((pedido.url.params["dataInicial"], pedido.url.params["dataFinal"]))
        return httpx.Response(200, json=[])

    cliente(responder).buscar(1, date(2010, 1, 1), FIM)

    assert periodos == [("01/01/2010", "30/12/2019"), ("31/12/2019", "22/12/2026")]


def teste_tenta_de_novo_quando_a_falha_e_passageira():
    respostas = iter([httpx.Response(503), httpx.Response(200, json=[])])
    esperas = []

    assert cliente(lambda _: next(respostas), esperas).buscar(1, INICIO, FIM) == []
    assert esperas == [2]


def teste_desiste_depois_de_tres_tentativas():
    pedidos = []

    def responder(pedido):
        pedidos.append(pedido)
        raise httpx.ConnectTimeout("sem resposta")

    with pytest.raises(FalhaNaFonte, match="indisponível"):
        cliente(responder).buscar(1, INICIO, FIM)
    assert len(pedidos) == 3


@pytest.mark.parametrize(
    "resposta",
    [
        httpx.Response(404, text="página não encontrada"),
        httpx.Response(406, json={"error": "janela de consulta de, no máximo, 10 anos"}),
        httpx.Response(200, text="<html>manutenção</html>"),
        httpx.Response(200, json=[{"data": "2026-12-02", "valor": "5.56"}]),
        httpx.Response(200, json=[{"data": "02/12/2026", "valor": ""}]),
        httpx.Response(200, json=[{"data": "02/12/2026", "valor": None}]),
    ],
)
def teste_recusa_resposta_inesperada(resposta):
    with pytest.raises(FalhaNaFonte, match="série 1"):
        cliente(lambda _: resposta).buscar(1, INICIO, FIM)
