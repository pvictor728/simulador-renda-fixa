FROM python:3.15-slim-trixie AS base
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PATH="/app/.venv/bin:$PATH"

FROM base AS dependencias
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

FROM dependencias AS testes
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen
COPY . .
CMD ["pytest"]

FROM base
COPY --from=dependencias /app/.venv .venv
COPY alembic.ini ./
COPY migrations migrations
COPY simulador simulador
USER nobody
EXPOSE 8000
CMD ["uvicorn", "simulador.api:app", "--host", "0.0.0.0", "--port", "8000"]
