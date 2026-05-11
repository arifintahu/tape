"""Health endpoints — split into `live` and `ready` per Kubernetes/L7 LB
conventions:

* `GET /healthz/live`  — process is alive. Always 200 if the event loop runs;
                         orchestrators poll this often, so it's cheap.
* `GET /healthz/ready` — service is ready to take traffic. Probes:
                         (a) database round-trip;
                         (b) chain RPC reachable (only when not demo_mode).
                         Returns 503 with the failing component on any failure.

The legacy `GET /health` is preserved as a redirect target for the existing
SDK + integration tests until they migrate.
"""

from __future__ import annotations

import asyncio

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .. import __version__
from ..config import settings
from ..db import async_session

router = APIRouter()


@router.get("/healthz/live", tags=["health"])
async def live() -> dict:
    return {"ok": True}


@router.get("/healthz/ready", tags=["health"])
async def ready() -> JSONResponse:
    checks: dict[str, dict] = {}

    # ---- Database round-trip ----
    try:
        async with async_session() as s:
            await s.execute(text("SELECT 1"))
        checks["database"] = {"ok": True}
    except Exception as e:
        checks["database"] = {"ok": False, "error": _short(e)}

    # ---- Chain RPC reachable (only when relevant) ----
    if not settings.demo_mode and settings.arc_rpc_url:
        try:
            from ..chain import chain  # local import: avoids web3 boot in demo path

            if chain.w3 is not None:
                # Wrap in wait_for so a hung RPC can't pin a readiness probe.
                await asyncio.wait_for(chain.w3.eth.chain_id, timeout=2)  # type: ignore[arg-type]
                checks["chain"] = {"ok": True}
            else:
                checks["chain"] = {"ok": False, "error": "chain client not configured"}
        except Exception as e:
            checks["chain"] = {"ok": False, "error": _short(e)}

    healthy = all(c.get("ok") for c in checks.values())
    body = {"ok": healthy, "checks": checks}
    return JSONResponse(status_code=200 if healthy else 503, content=body)


@router.get("/health", tags=["health"])
async def health_legacy() -> dict:
    """Back-compat — same payload `/health` returned in v0.1.0.

    The SDK + integration suite key off the `demo_mode` and `chain_id`
    fields; we keep both so existing pinned versions don't break.
    """
    return {
        "ok": True,
        "demo_mode": settings.demo_mode,
        "chain_id": settings.arc_chain_id,
        "service": "tape-listener",
        "version": __version__,
    }


def _short(exc: Exception, n: int = 120) -> str:
    s = repr(exc)
    return s if len(s) <= n else s[: n - 1] + "…"
