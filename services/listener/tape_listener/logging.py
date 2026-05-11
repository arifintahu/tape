"""Structured logging config — console-pretty in dev, JSON in prod.

Single entry point: `configure_logging()`. Reads `LOG_LEVEL` and
`LOG_FORMAT` (env "json" or "console") from settings; called once during
FastAPI lifespan startup. The structlog config also installs a contextvar
for the per-request `request_id` so every log line in a request scope is
traceable.
"""

from __future__ import annotations

import logging
import sys
from contextvars import ContextVar

import structlog

from .config import settings

_request_id: ContextVar[str | None] = ContextVar("request_id", default=None)


def set_request_id(rid: str | None) -> None:
    _request_id.set(rid)


def get_request_id() -> str | None:
    return _request_id.get()


def _add_request_id(_logger, _method, event_dict):
    rid = _request_id.get()
    if rid:
        event_dict["request_id"] = rid
    return event_dict


def configure_logging() -> None:
    """Idempotent: safe to call multiple times.

    Production renders JSON for ingestion by log aggregators; dev renders the
    classic structlog console output. The stdlib root logger is bridged so
    third-party libraries (uvicorn, sqlalchemy) flow through the same pipe.
    """
    level = getattr(logging, settings.log_level.upper(), logging.INFO)

    shared_processors = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
        _add_request_id,
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
    ]

    if settings.log_format == "json":
        renderer: structlog.types.Processor = structlog.processors.JSONRenderer()
    else:
        renderer = structlog.dev.ConsoleRenderer(colors=sys.stdout.isatty())

    structlog.configure(
        processors=[*shared_processors, renderer],
        wrapper_class=structlog.make_filtering_bound_logger(level),
        cache_logger_on_first_use=True,
    )

    # Root logger bridge so uvicorn/sqlalchemy/httpx logs match.
    root = logging.getLogger()
    root.setLevel(level)
    for h in list(root.handlers):
        root.removeHandler(h)
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter("%(message)s"))
    root.addHandler(handler)
