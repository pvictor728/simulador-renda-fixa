import time
from collections.abc import Callable

import httpx

TENTATIVAS = 3


class FalhaNaFonte(Exception):
    pass


class FalhaPassageira(Exception):
    pass


def conferir_status(resposta: httpx.Response) -> None:
    if resposta.status_code == 429 or resposta.status_code >= 500:
        raise FalhaPassageira(f"resposta {resposta.status_code}")


def com_tentativas[T](
    fonte: str, acao: Callable[[], T], esperar: Callable[[float], None] = time.sleep
) -> T:
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            return acao()
        except (httpx.TransportError, FalhaPassageira) as erro:
            motivo = str(erro) or type(erro).__name__
        if tentativa < TENTATIVAS:
            esperar(2**tentativa)
    raise FalhaNaFonte(f"{fonte} indisponível ({motivo})")
