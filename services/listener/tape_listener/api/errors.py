"""Error handlers — translate any exception into RFC 7807 `application/problem+json`.

Why: in production we don't want stack traces leaking to clients (security)
and we want every failure to have a stable shape (machine-readable). The
handlers are wired from `main.py` so this module has no FastAPI side effects.
"""

from __future__ import annotations

from typing import Any

import structlog
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
# Starlette's HTTPException is the type raised by unmatched-route 404s and by
# FastAPI's own HTTPException (which subclasses it). Hooking the parent makes
# both flow through our handler.
from starlette.exceptions import HTTPException

log = structlog.get_logger("tape.errors")


PROBLEM_TYPE = "https://docs.tape.fi/errors"


def _problem(
    *,
    status: int,
    title: str,
    detail: str | None = None,
    type_: str = PROBLEM_TYPE,
    extra: dict[str, Any] | None = None,
) -> JSONResponse:
    body: dict[str, Any] = {
        "type": type_,
        "title": title,
        "status": status,
    }
    if detail:
        body["detail"] = detail
    if extra:
        body.update(extra)
    return JSONResponse(
        status_code=status,
        content=body,
        media_type="application/problem+json",
    )


async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    return _problem(
        status=exc.status_code,
        title=exc.detail if isinstance(exc.detail, str) else "HTTP error",
        detail=str(exc.detail) if not isinstance(exc.detail, str) else None,
    )


async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return _problem(
        status=422,
        title="Validation failed",
        detail="One or more request parameters didn't match the expected schema.",
        extra={"errors": exc.errors()},
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Last-ditch handler: log the full traceback, return a generic 500.

    Never leak the exception message — it can contain credentials, internal
    paths, or SQL fragments. Log it server-side keyed by request_id.
    """
    log.exception("unhandled_exception", path=request.url.path, method=request.method)
    return _problem(
        status=500,
        title="Internal server error",
        detail="Something went wrong on our side. The incident has been logged.",
    )


def register(app: FastAPI) -> None:
    """Wire every handler onto the app. Call this once from `main.py`."""
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)
