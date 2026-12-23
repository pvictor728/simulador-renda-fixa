import time
from collections.abc import Callable
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation

import httpx

from simulador.fontes import FalhaNaFonte, com_tentativas, conferir_status

URL = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.{serie}/dados"
# O Banco Central recusa consultas de séries diárias com mais de 10 anos.
JANELA = timedelta(days=3650)


class BancoCentral:
    def __init__(self, http: httpx.Client, esperar: Callable[[float], None] = time.sleep):
        self._http = http
        self._esperar = esperar

    def buscar(self, serie: int, inicio: date, fim: date) -> list[tuple[date, Decimal]]:
        valores = []
        while inicio <= fim:
            fim_da_janela = min(inicio + JANELA, fim)
            valores += self._buscar_janela(serie, inicio, fim_da_janela)
            inicio = fim_da_janela + timedelta(days=1)
        return valores

    def _buscar_janela(self, serie: int, inicio: date, fim: date) -> list[tuple[date, Decimal]]:
        resposta = self._pedir(
            URL.format(serie=serie),
            {
                "formato": "json",
                "dataInicial": f"{inicio:%d/%m/%Y}",
                "dataFinal": f"{fim:%d/%m/%Y}",
            },
        )
        # Período sem valores vem como 404, e não como lista vazia.
        if resposta.status_code == 404 and "Value(s) not found" in resposta.text:
            return []
        if resposta.status_code != 200:
            raise FalhaNaFonte(f"série {serie}: resposta {resposta.status_code}")
        try:
            itens = sorted(_ler(item) for item in resposta.json())
        except (ValueError, KeyError, TypeError, InvalidOperation) as erro:
            raise FalhaNaFonte(f"série {serie}: resposta em formato inesperado") from erro
        # A TR repete o dia 1º com dois períodos; vale o mais longo, de um mês inteiro.
        return list({data: valor for data, _, valor in itens}.items())

    def _pedir(self, url: str, parametros: dict[str, str]) -> httpx.Response:
        def pedir() -> httpx.Response:
            resposta = self._http.get(url, params=parametros)
            conferir_status(resposta)
            return resposta

        return com_tentativas("Banco Central", pedir, self._esperar)


def _ler(item: dict[str, str]) -> tuple[date, date, Decimal]:
    valor = Decimal(item["valor"])
    if not valor.is_finite():
        raise ValueError("valor não numérico")
    data = _ler_data(item["data"])
    return data, _ler_data(item["dataFim"]) if "dataFim" in item else data, valor


def _ler_data(texto: str) -> date:
    return datetime.strptime(texto, "%d/%m/%Y").date()  # noqa: DTZ007
