"""High-level buyer client.

Two modes:

* **demo**: hits `/stream/{trader}?demo=1` on a running tape-listener with no
  chain calls. Used for the hackathon demo and local development.
* **live**: signs `AccessGate.requestDecision()` per decision, waits for the
  emitted `DecisionAccessed`, then GETs `/decisions/{trader}/{id}?buyer=...`.

Both modes return the same `Decision` objects so application code is identical.
"""

from __future__ import annotations

import json
import os
import time
from collections.abc import Iterator
from dataclasses import dataclass

import httpx

from .types import Decision, DelayTolerance
from .wallet import BuyerWallet, ChainConfig


@dataclass
class TapeConfig:
    api_url: str = "http://localhost:8000"
    demo_mode: bool = True
    private_key: str | None = None
    max_allowance_usdc: float = 50.0

    @classmethod
    def from_env(cls) -> "TapeConfig":
        return cls(
            api_url=os.environ.get("TAPE_API_URL", "http://localhost:8000").rstrip("/"),
            demo_mode=os.environ.get("TAPE_DEMO_MODE", "1") not in ("0", "false", "False"),
            private_key=os.environ.get("TAPE_BUYER_PRIVATE_KEY") or None,
            max_allowance_usdc=float(os.environ.get("TAPE_BUYER_USDC_ALLOWANCE", "50")),
        )


class Tape:
    """Connection handle to a running Tape API. Holds wallet + http client."""

    def __init__(self, cfg: TapeConfig | None = None):
        self.cfg = cfg or TapeConfig.from_env()
        self._http = httpx.Client(base_url=self.cfg.api_url, timeout=30.0)
        self._wallet: BuyerWallet | None = None
        if not self.cfg.demo_mode:
            chain = ChainConfig.from_env()
            if chain is None or not self.cfg.private_key:
                raise RuntimeError(
                    "live mode requires TAPE_BUYER_PRIVATE_KEY + ARC_RPC_URL + USDC_ADDRESS + "
                    "ACCESS_GATE_ADDRESS + PAYMENT_ROUTER_ADDRESS"
                )
            self._wallet = BuyerWallet(self.cfg.private_key, chain)
            self._wallet.ensure_allowance(self.cfg.max_allowance_usdc)

    # ---- streams ----

    def subscribe(
        self,
        trader_addr: str,
        max_per_query: float = 2.0,
        delay_tolerance: DelayTolerance = "realtime",
    ) -> "DecisionStream":
        return DecisionStream(self, [trader_addr.lower()], max_per_query, delay_tolerance)

    def basket(
        self,
        trader_addrs: list[str],
        max_per_query: float = 2.0,
        delay_tolerance: DelayTolerance = "realtime",
    ) -> "DecisionStream":
        return DecisionStream(
            self, [a.lower() for a in trader_addrs], max_per_query, delay_tolerance
        )

    def aggregate(
        self,
        feed: str = "top-10",
        max_per_query: float = 2.0,
        delay_tolerance: DelayTolerance = "realtime",
    ) -> "DecisionStream":
        n = int(feed.split("-")[1]) if "-" in feed else 10
        addrs = self._http.get(f"/traders/top?n={n}").json()["top"]
        return DecisionStream(self, addrs, max_per_query, delay_tolerance)

    # ---- catalog ----

    def list_traders(self, min_sharpe: float = 0, limit: int = 50) -> list[dict]:
        r = self._http.get(f"/traders?min_sharpe={min_sharpe}&limit={limit}")
        r.raise_for_status()
        return r.json()["traders"]

    def trader(self, address: str) -> dict:
        r = self._http.get(f"/traders/{address}")
        r.raise_for_status()
        return r.json()

    # ---- internals ----

    def _pay_and_fetch(self, trader: str, decision_id: str) -> Decision:
        if self.cfg.demo_mode:
            r = self._http.get(f"/decisions/{trader}/{decision_id}?demo=1")
        else:
            assert self._wallet is not None
            tx = self._wallet.request_decision(trader, decision_id)
            buyer = self._wallet.address
            # Backend records the AccessGate event before the tx returns the
            # next block; small retry loop covers that gap.
            r = self._fetch_with_retry(trader, decision_id, buyer)
            r.headers.setdefault("X-Tape-Tx", tx)
        r.raise_for_status()
        return Decision.model_validate(r.json())

    def _fetch_with_retry(self, trader: str, decision_id: str, buyer: str) -> httpx.Response:
        for backoff in (0.4, 0.8, 1.6, 3.2):
            r = self._http.get(f"/decisions/{trader}/{decision_id}?buyer={buyer}")
            if r.status_code != 402:
                return r
            time.sleep(backoff)
        return r


class DecisionStream:
    """Iterator over decisions for one or more traders.

    Polls the listener's SSE stream in demo mode, or polls /decisions in live
    mode and pays per item. Tracks `spent_usdc` and `received_count` so client
    code can show progress (the design's RunPanel does exactly this).
    """

    def __init__(
        self, tape: Tape, traders: list[str], max_per_query: float, delay_tolerance: DelayTolerance
    ):
        self.tape = tape
        self.traders = traders
        self.max_per_query = max_per_query
        self.delay_tolerance = delay_tolerance
        self.spent_usdc: float = 0.0
        self.received_count: int = 0
        self._http = tape._http

    def __iter__(self) -> Iterator[Decision]:
        if self.tape.cfg.demo_mode and len(self.traders) == 1:
            yield from self._demo_sse(self.traders[0])
            return
        # Multi-trader or live mode → poll /decisions for each, dedup by id.
        seen: set[str] = set()
        while True:
            had_new = False
            for t in self.traders:
                rs = self._http.get(f"/decisions/{t}?limit=50&preview=1").json()["decisions"]
                for preview in rs:
                    did = preview["decision_id"]
                    key = f"{t}:{did}"
                    if key in seen:
                        continue
                    seen.add(key)
                    d = self.tape._pay_and_fetch(t, did)
                    self.spent_usdc += min(self.max_per_query, _price(d, self.max_per_query))
                    self.received_count += 1
                    had_new = True
                    yield d
            if not had_new:
                time.sleep(2.0)

    def _demo_sse(self, trader: str) -> Iterator[Decision]:
        """Server-sent events from /stream/{trader}?demo=1."""
        with self._http.stream("GET", f"/stream/{trader}?demo=1", timeout=None) as r:
            r.raise_for_status()
            buf = ""
            for chunk in r.iter_text():
                buf += chunk
                while "\n\n" in buf:
                    event, buf = buf.split("\n\n", 1)
                    payload = _parse_sse(event)
                    if payload is None:
                        continue
                    d = Decision.model_validate(payload)
                    self.spent_usdc += min(self.max_per_query, 1.20)  # demo flat rate
                    self.received_count += 1
                    yield d


def _parse_sse(event: str) -> dict | None:
    for line in event.splitlines():
        if line.startswith("data:"):
            try:
                return json.loads(line[len("data:") :].strip())
            except json.JSONDecodeError:
                return None
    return None


def _price(decision: Decision, cap: float) -> float:
    """Best-effort price guess for spend tallies; backend is source of truth."""
    return min(cap, 1.20)


# ---- module-level convenience ----

_default: Tape | None = None


def _get_default() -> Tape:
    global _default
    if _default is None:
        _default = Tape()
    return _default


def subscribe(
    trader_addr: str, max_per_query: float = 2.0, delay_tolerance: DelayTolerance = "realtime"
) -> DecisionStream:
    """Subscribe to one trader."""
    return _get_default().subscribe(trader_addr, max_per_query, delay_tolerance)


def basket(
    trader_addrs: list[str],
    max_per_query: float = 2.0,
    delay_tolerance: DelayTolerance = "realtime",
) -> DecisionStream:
    """Subscribe to many traders interleaved in one stream."""
    return _get_default().basket(trader_addrs, max_per_query, delay_tolerance)


def aggregate(
    feed: str = "top-10",
    max_per_query: float = 2.0,
    delay_tolerance: DelayTolerance = "realtime",
) -> DecisionStream:
    """Subscribe to a curated feed: 'top-10', 'top-25', 'top-50'."""
    return _get_default().aggregate(feed, max_per_query, delay_tolerance)
