from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from simulador.config import config

engine = create_engine(config.url_banco, pool_pre_ping=True)
NovaSessao = sessionmaker(engine)


def obter_sessao() -> Iterator[Session]:
    with NovaSessao() as sessao:
        yield sessao
