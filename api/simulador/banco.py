from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from simulador.config import config

engine = create_engine(
    config.url_banco,
    pool_pre_ping=True,
    pool_size=3,
    max_overflow=2,
    connect_args={"connect_timeout": 10},
)
NovaSessao = sessionmaker(engine)


def obter_sessao() -> Iterator[Session]:
    with NovaSessao() as sessao:
        yield sessao


@contextmanager
def trava(numero: int) -> Iterator[bool]:
    """Trava do PostgreSQL. Entrega False se outro processo já estiver com ela.

    Usa uma conexão própria: se o processo morrer, o banco solta a trava sozinho.
    """
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conexao:
        livre = conexao.scalar(select(func.pg_try_advisory_lock(numero)))
        try:
            yield livre
        finally:
            if livre:
                conexao.execute(select(func.pg_advisory_unlock(numero)))
