"""Request-scoped middleware: assigns a request_id, logs request/response,
records latency. Single function `register(app)` so `main.py` doesn't need
to know any details.
"""

from __future__ import annotations

import time
import uuid

import structlog
from fastapi import FastAPI, Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

from ..logging import set_request_id

log = structlog.get_logger("tape.http")


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex
        set_request_id(rid)
        start = time.perf_counter()
        try:
            response: Response = await call_next(request)
        except Exception:
            # The unhandled-exception handler will turn this into a 500 JSON;
            # we log the timing here so even errored requests have a
            # latency record.
            elapsed_ms = (time.perf_counter() - start) * 1000
            log.error(
                "http.request",
                method=request.method,
                path=request.url.path,
                status=500,
                ms=round(elapsed_ms, 1),
            )
            raise
        elapsed_ms = (time.perf_counter() - start) * 1000
        response.headers["x-request-id"] = rid
        # Skip access logs for the high-frequency liveness probe — orchestrators
        # poll this every few seconds and it just adds noise.
        if request.url.path not in ("/healthz/live",):
            log.info(
                "http.request",
                method=request.method,
                path=request.url.path,
                status=response.status_code,
                ms=round(elapsed_ms, 1),
            )
        return response


def register(app: FastAPI) -> None:
    app.add_middleware(RequestContextMiddleware)
