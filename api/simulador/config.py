from datetime import date, datetime
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings
from sqlalchemy import URL

FUSO = ZoneInfo("America/Sao_Paulo")


class Config(BaseSettings):
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "simulador"
    db_user: str = "simulador"
    db_password: str
    inicio_historico: date = date(2020, 1, 1)

    @property
    def url_banco(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.db_user,
            password=self.db_password,
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
        )


config = Config()


def hoje() -> date:
    return datetime.now(FUSO).date()
