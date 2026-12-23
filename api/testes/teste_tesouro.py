from datetime import date
from decimal import Decimal

import httpx
import pytest

from simulador.fontes import FalhaNaFonte
from simulador.tesouro import TesouroTransparente, Titulo

HOJE = date(2026, 12, 22)
CABECALHO = (
    "Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;"
    "PU Compra Manha;PU Venda Manha;PU Base Manha\n"
)


def buscar(*respostas):
    respostas = iter(respostas)
    http = httpx.Client(transport=httpx.MockTransport(lambda _: next(respostas)))
    return TesouroTransparente(http, esperar=lambda _: None).buscar(HOJE)


def teste_guarda_o_dia_mais_recente_de_cada_titulo_a_vencer():
    arquivo = CABECALHO + (
        "Tesouro Selic;01/03/2031;18/12/2026;0,10;0,11;20450,00;20440,00;20440,00\n"
        "Tesouro Selic;01/03/2031;21/12/2026;0,11;0,12;20472,31;20453,28;20453,28\n"
        "Tesouro Selic;01/03/2031;17/12/2026;0,09;0,10;20400,00;20390,00;20390,00\n"
        "Tesouro Prefixado;01/01/2016;30/05/2012;9,46;9,52;723,32;721,90;721,64\n"
    )

    assert buscar(httpx.Response(200, text=arquivo)) == [
        Titulo(
            tipo="Tesouro Selic",
            vencimento=date(2031, 3, 1),
            data_base=date(2026, 12, 21),
            taxa_compra=Decimal("0.11"),
            preco_compra=Decimal("20472.31"),
        )
    ]


def teste_tenta_de_novo_quando_a_falha_e_passageira():
    linha = "Tesouro Selic;01/03/2031;21/12/2026;0,11;0,12;20472,31;20453,28;20453,28\n"

    assert len(buscar(httpx.Response(503), httpx.Response(200, text=CABECALHO + linha))) == 1


@pytest.mark.parametrize(
    "resposta",
    [
        httpx.Response(404),
        httpx.Response(200, text=CABECALHO),
        httpx.Response(200, text="<html>manutenção</html>\n<p>volte depois</p>\n"),
        httpx.Response(200, text=CABECALHO + "Tesouro Selic;01/03/2031;21/12/2026;;;;;\n"),
        httpx.Response(200, text=CABECALHO + "Tesouro Selic;01/03/2031;21/12"),
    ],
)
def teste_recusa_resposta_inesperada(resposta):
    with pytest.raises(FalhaNaFonte, match="Tesouro"):
        buscar(resposta)
