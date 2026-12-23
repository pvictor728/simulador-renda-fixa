ARG SUPERCRONIC=https://github.com/aptible/supercronic/releases/download/v0.2.52

FROM python:3.15-slim-trixie AS base
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PATH="/app/.venv/bin:$PATH"

# A imagem oficial vem sem os arquivos compilados. Sem eles, a API demora mais a ligar.
RUN python -m compileall -q "$(python -c 'import sysconfig; print(sysconfig.get_path("stdlib"))')"

FROM base AS dependencias
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

FROM dependencias AS testes
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen
COPY . .
CMD ["pytest"]

FROM base AS app
COPY --from=dependencias /app/.venv .venv
COPY alembic.ini ./
COPY migrations migrations
COPY certificados certificados
COPY simulador simulador
RUN python -m compileall -q simulador
USER nobody
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn simulador.api:app --host 0.0.0.0 --port ${PORT:-8000}"]

FROM scratch AS supercronic-amd64
ARG SUPERCRONIC
ADD --chmod=755 --checksum=sha256:e618162b8c48b42027460defcfebf68349011c99c65e263a9965623a035be48f \
    ${SUPERCRONIC}/supercronic-linux-amd64 /supercronic

FROM scratch AS supercronic-arm64
ARG SUPERCRONIC
ADD --chmod=755 --checksum=sha256:24b5a952bd025cb4d49f900b9c68e3d7c525e155296b08457cb9bc6514be2a1d \
    ${SUPERCRONIC}/supercronic-linux-arm64 /supercronic

FROM supercronic-${TARGETARCH} AS supercronic

FROM app AS agendador
COPY --from=supercronic /supercronic /usr/local/bin/supercronic
COPY agenda ./
RUN supercronic -test agenda
CMD ["supercronic", "-passthrough-logs", "agenda"]

FROM app
