from logging.config import fileConfig

from alembic import context

from simulador.banco import engine
from simulador.modelos import Base

fileConfig(context.config.config_file_name, disable_existing_loggers=False)

with engine.connect() as conexao:
    context.configure(connection=conexao, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
