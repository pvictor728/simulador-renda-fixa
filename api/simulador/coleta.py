import logging
import sys
from dataclasses import asdict
from datetime import UTC, date, datetime

import httpx
from sqlalchemy import delete, func, literal_column, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from simulador.banco import NovaSessao, trava
from simulador.bcb import BancoCentral
from simulador.config import config, hoje
from simulador.fontes import FalhaNaFonte
from simulador.modelos import Coleta, Indicador, TituloTesouro, Valor
from simulador.tesouro import TesouroTransparente

log = logging.getLogger("coleta")

# Número qualquer, desde que só a coleta use.
TRAVA = 7281


def coletar_indicadores(
    sessao: Session, banco_central: BancoCentral, inicio: date, hoje: date
) -> bool:
    """Atualiza todos os indicadores. Devolve False se algum falhar."""
    tudo_certo = True
    for codigo, serie in sessao.execute(
        select(Indicador.codigo, Indicador.serie_sgs).order_by(Indicador.codigo)
    ).all():
        ultima = sessao.scalar(select(func.max(Valor.data)).where(Valor.indicador_codigo == codigo))
        try:
            # Inclui a última data já salva, para receber uma possível correção.
            valores = banco_central.buscar(serie, ultima or inicio, hoje)
        except FalhaNaFonte as erro:
            log.error("%s: %s", codigo, erro)
            tudo_certo = False
            continue
        novos = _salvar(sessao, codigo, valores)
        sessao.commit()
        log.info("%s: %d novos", codigo, novos)
    return tudo_certo


def _salvar(sessao: Session, codigo: str, valores: list[tuple[date, object]]) -> int:
    if not valores:
        return 0
    comando = insert(Valor)
    comando = comando.on_conflict_do_update(
        index_elements=[Valor.indicador_codigo, Valor.data],
        set_={"valor": comando.excluded.valor},
    ).returning(literal_column("(xmax = 0)"))  # xmax = 0 só em linha recém-inserida
    linhas = [{"indicador_codigo": codigo, "data": d, "valor": v} for d, v in valores]
    return sum(sessao.scalars(comando, linhas))


def coletar_titulos(sessao: Session, tesouro: TesouroTransparente, hoje: date) -> bool:
    """Troca os títulos salvos pelos atuais. Se a busca falhar, mantém os antigos."""
    try:
        titulos = tesouro.buscar(hoje)
    except FalhaNaFonte as erro:
        log.error("tesouro: %s", erro)
        return False
    sessao.execute(delete(TituloTesouro))
    sessao.execute(insert(TituloTesouro), [asdict(titulo) for titulo in titulos])
    sessao.commit()
    log.info("tesouro: %d títulos, preços de %s", len(titulos), max(t.data_base for t in titulos))
    return True


def coletar(
    banco_central: BancoCentral, tesouro: TesouroTransparente, inicio: date, hoje: date
) -> bool:
    """Coleta tudo e registra o resultado. Se já houver outra em andamento, não faz nada."""
    with trava(TRAVA) as livre, NovaSessao() as sessao:
        if not livre:
            log.warning("já existe uma coleta em andamento")
            return True
        comeco = datetime.now(UTC)
        resultados = [
            coletar_indicadores(sessao, banco_central, inicio, hoje),
            coletar_titulos(sessao, tesouro, hoje),
        ]
        sucesso = all(resultados)
        sessao.add(Coleta(inicio=comeco, fim=datetime.now(UTC), sucesso=sucesso))
        sessao.commit()
        return sucesso


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    with httpx.Client(timeout=30) as http:
        sucesso = coletar(
            BancoCentral(http), TesouroTransparente(http), config.inicio_historico, hoje()
        )
    return 0 if sucesso else 1


if __name__ == "__main__":
    sys.exit(main())
