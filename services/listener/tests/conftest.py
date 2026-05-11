"""Pytest fixtures.

The listener creates its async engine at module import time keyed off
`DATABASE_URL`. We point that at a per-session SQLite file *before* any
`tape_listener` import happens, so the test session gets an isolated DB
without polluting `./data/tape.db`.

We deliberately bypass the FastAPI lifespan: the lifespan starts the
HLListener + Pinner background tasks, which both touch the DB and would
race with test queries. Tests run init_db + seed_if_empty manually instead.
"""

from __future__ import annotations

import asyncio
import os
import tempfile
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
import pytest_asyncio


# IMPORTANT: must run before tape_listener is imported anywhere.
_TMP = Path(tempfile.mkdtemp(prefix="tape-test-"))
_DB_PATH = _TMP / "test.db"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_DB_PATH.as_posix()}"
os.environ["DEMO_MODE"] = "true"
os.environ["HL_WHITELIST"] = ""


@pytest.fixture(scope="session")
def event_loop():
    """One loop per session so the session-scoped async fixtures share it."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="session")
async def app():
    """Initialise the DB + seed once for the whole test session.

    No lifespan, no background tasks — tests own startup explicitly.
    """
    from tape_listener.db import init_db
    from tape_listener.main import app as fastapi_app
    from tape_listener.seed import seed_if_empty

    await init_db()
    await seed_if_empty()
    yield fastapi_app


@pytest_asyncio.fixture
async def client(app) -> AsyncIterator:
    from httpx import ASGITransport, AsyncClient

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture(scope="session", autouse=True)
def _cleanup_tmp():
    yield
    try:
        import shutil

        shutil.rmtree(_TMP, ignore_errors=True)
    except Exception:
        pass
