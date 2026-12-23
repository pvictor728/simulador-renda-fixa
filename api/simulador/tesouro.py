import csv
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation

import httpx

from simulador.fontes import FalhaNaFonte, com_tentativas, conferir_status

URL = (
    "https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3"
    "/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv"
)


@dataclass(frozen=True)
class Titulo:
    tipo: str
    vencimento: date
    data_base: date
    taxa_compra: Decimal
    preco_compra: Decimal


class TesouroTransparente:
    def __init__(self, http: httpx.Client, esperar: Callable[[float], None] = time.sleep):
        self._http = http
        self._esperar = esperar

    def buscar(self, hoje: date) -> list[Titulo]:
        """Preço mais recente de cada título ainda não vencido."""

        def baixar() -> list[Titulo]:
            with self._http.stream("GET", URL) as resposta:
                conferir_status(resposta)
                if resposta.status_code != 200:
                    raise FalhaNaFonte(f"Tesouro: resposta {resposta.status_code}")
                return _mais_recentes(resposta.iter_lines(), hoje)

        titulos = com_tentativas("Tesouro Transparente", baixar, self._esperar)
        if not titulos:
            raise FalhaNaFonte("Tesouro: arquivo sem títulos a vencer")
        return titulos


def _mais_recentes(linhas: Iterable[str], hoje: date) -> list[Titulo]:
    # O arquivo tem todo o histórico desde 2002, sem ordem garantida.
    recentes: dict[tuple[str, str], tuple[date, dict[str, str]]] = {}
    try:
        for linha in csv.DictReader(linhas, delimiter=";"):
            chave = linha["Tipo Titulo"], linha["Data Vencimento"]
            data_base = _ler_data(linha["Data Base"])
            if chave not in recentes or data_base > recentes[chave][0]:
                recentes[chave] = data_base, linha
        titulos = [
            Titulo(
                tipo=tipo,
                vencimento=_ler_data(vencimento),
                data_base=data_base,
                taxa_compra=_ler_numero(linha["Taxa Compra Manha"]),
                preco_compra=_ler_numero(linha["PU Compra Manha"]),
            )
            for (tipo, vencimento), (data_base, linha) in recentes.items()
            if _ler_data(vencimento) > hoje
        ]
    except (KeyError, ValueError, AttributeError, InvalidOperation) as erro:
        raise FalhaNaFonte("Tesouro: arquivo em formato inesperado") from erro
    return titulos


def _ler_data(texto: str) -> date:
    dia, mes, ano = texto.split("/")
    return date(int(ano), int(mes), int(dia))


def _ler_numero(texto: str) -> Decimal:
    return Decimal(texto.replace(".", "").replace(",", "."))
