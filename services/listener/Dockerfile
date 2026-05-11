# Tape listener — FastAPI + Hyperliquid WS + chain pinner.
# Multi-stage so the runtime image doesn't carry build toolchain weight.

FROM python:3.13-slim AS builder

ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /build

# Build deps for the few wheels that may compile from source on alpine; on
# slim everything currently has prebuilt manylinux wheels but we keep these
# as cheap insurance against a future bump.
RUN apt-get update && apt-get install -y --no-install-recommends \
        gcc \
        libffi-dev \
    && rm -rf /var/lib/apt/lists/*

COPY services/listener/pyproject.toml ./
COPY services/listener/tape_listener ./tape_listener

RUN pip install --upgrade pip \
    && pip wheel --wheel-dir /wheels .


FROM python:3.13-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir /wheels/*.whl \
    && rm -rf /wheels

COPY services/listener/tape_listener ./tape_listener

# Run as non-root.
RUN useradd --system --uid 1001 --no-create-home tape \
    && mkdir -p /app/data \
    && chown -R tape:tape /app
USER tape

EXPOSE 8000

# Lifespan handles init_db + seed_if_empty on first boot.
CMD ["uvicorn", "tape_listener.main:app", "--host", "0.0.0.0", "--port", "8000"]
