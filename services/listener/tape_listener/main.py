"""FastAPI entry point — wires HL listener, pinner, and chain event loop into
the service lifecycle.

In `demo_mode` (default) all background workers no-op so the HTTP API can
serve the seeded data with zero infra. In live mode the workers run against
real Postgres + Arc.
"""

from __future__ import annotations

import asyncio
import contextlib
import os

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .access import record_access, record_payment
from .api import decisions as decisions_api
from .api import errors as errors_api
from .api import health as health_api
from .api import middleware as middleware_api
from .api import stats as stats_api
from .api import traders as traders_api
from .chain import chain
from .config import settings
from .db import init_db
from .hl_listener import HLListener, persist_decision
from .logging import configure_logging
from .pinner import Pinner
from .seed import seed_if_empty

log = structlog.get_logger("tape.main")


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    """Boot order: logging → DB → seed → workers → chain tail.

    Teardown is the inverse so workers stop cleanly before the connection
    pool tears down underneath them.
    """
    configure_logging()
    os.makedirs("data", exist_ok=True)

    await init_db()
    if settings.seed_on_startup:
        await seed_if_empty()

    listener = HLListener(on_decision=persist_decision)
    pinner = Pinner()
    listener.start()
    pinner.start()

    chain_task: asyncio.Task | None = None
    if not settings.demo_mode:
        chain_task = asyncio.create_task(
            chain.follow_payment_events(record_payment, record_access),
            name="chain-events",
        )

    log.info(
        "tape.startup",
        demo_mode=settings.demo_mode,
        chain_id=settings.arc_chain_id,
        version=__version__,
    )
    try:
        yield
    finally:
        log.info("tape.shutdown")
        await listener.stop()
        await pinner.stop()
        if chain_task:
            chain_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await chain_task


app = FastAPI(
    title="Tape Listener",
    version=__version__,
    description=(
        "FastAPI backend for Tape — a marketplace where AI agents pay traders for "
        "their decisions, settled on Arc."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    allow_credentials=False,
)

middleware_api.register(app)
errors_api.register(app)

app.include_router(health_api.router)
app.include_router(traders_api.router)
app.include_router(decisions_api.router)
app.include_router(stats_api.router)


@app.get("/", tags=["meta"])
async def root() -> dict:
    """Service catalogue — handy for human spelunking + smoke-testing."""
    return {
        "service": "tape-listener",
        "version": __version__,
        "docs": "/docs",
        "endpoints": [
            "/healthz/live",
            "/healthz/ready",
            "/health",  # legacy
            "/stats",
            "/traders",
            "/traders/top",
            "/traders/{address}",
            "/decisions/{trader}",
            "/decisions/{trader}/{decision_id}",
            "/stream/{trader}",
            "/buyers/{trader}",
        ],
    }
