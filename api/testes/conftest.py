import pytest
from alembic import command
from alembic.config import Config as ConfigAlembic
from fastapi.testclient import TestClient
from sqlalchemy import delete

from simulador.api import app, recentes
from simulador.banco import NovaSessao
from simulador.config import config
from simulador.modelos import Coleta, TituloTesouro, Valor


@pytest.fixture(scope="session", autouse=True)
def banco_migrado():
    # Os testes apagam os dados.
    assert config.db_name.endswith("_testes")
    command.upgrade(ConfigAlembic("alembic.ini"), "head")


@pytest.fixture
def sessao():
    with NovaSessao() as sessao:
        sessao.execute(delete(Valor))
        sessao.execute(delete(TituloTesouro))
        sessao.execute(delete(Coleta))
        sessao.commit()
        yield sessao


@pytest.fixture
def api():
    recentes.clear()
    with TestClient(app) as cliente:
        yield cliente
