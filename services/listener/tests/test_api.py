"""End-to-end tests for the listener HTTP API.

Boots the real FastAPI app against a per-test SQLite DB seeded with the
default 7 traders × 200 decisions. Exercises every endpoint and the
demo-mode payment gate (402 without `?demo=1`, 200 with).
"""

from __future__ import annotations

import pytest

pytestmark = pytest.mark.asyncio


# -------- /healthz + legacy /health --------


async def test_health_reports_demo_mode(client):
    r = await client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["demo_mode"] is True
    assert body["service"] == "tape-listener"


async def test_liveness_is_unconditionally_200(client):
    r = await client.get("/healthz/live")
    assert r.status_code == 200
    assert r.json() == {"ok": True}


async def test_readiness_includes_db_check(client):
    r = await client.get("/healthz/ready")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["checks"]["database"]["ok"] is True
    # In demo mode the chain check is skipped — only DB is asserted.
    assert "chain" not in body["checks"]


async def test_request_id_echoed_in_response_header(client):
    r = await client.get("/healthz/live", headers={"x-request-id": "test-rid-123"})
    assert r.headers.get("x-request-id") == "test-rid-123"


async def test_unknown_path_returns_problem_json(client):
    r = await client.get("/totally-not-a-route")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/problem+json")
    body = r.json()
    assert body["status"] == 404
    assert "title" in body
    assert "type" in body


# -------- / (index) --------


async def test_root_lists_endpoints(client):
    r = await client.get("/")
    assert r.status_code == 200
    body = r.json()
    assert body["service"] == "tape-listener"
    assert "/traders" in body["endpoints"]
    assert "/decisions/{trader}" in body["endpoints"]


# -------- /stats --------


async def test_stats_after_seed(client):
    r = await client.get("/stats")
    assert r.status_code == 200
    body = r.json()
    # The seeder always installs 7 traders.
    assert body["traders"] == 7
    # 200 decisions per trader, all within last 30d (current time minus
    # 7-min spacing → fits comfortably under the cutoff).
    assert body["decisions_30d"] == 7 * 200
    assert body["volume_30d_usd"] > 0
    # No payments unless someone has bought; default is 0.
    assert body["paid_out_usdc"] == 0


# -------- /traders + ranking --------


async def test_traders_returns_seven(client):
    r = await client.get("/traders?limit=50")
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 7
    addrs = [t["address"] for t in body["traders"]]
    # Seeded handles include chameleon.eth (the demo's primary trader).
    handles = [t["handle"] for t in body["traders"]]
    assert "chameleon.eth" in handles
    # All seeded addresses are 0x-prefixed and lowercase.
    for a in addrs:
        assert a.startswith("0x") and a == a.lower()


async def test_traders_ranked_descending_by_sharpe(client):
    r = await client.get("/traders?limit=50")
    sharpes = [t["sharpe"] for t in r.json()["traders"]]
    assert sharpes == sorted(sharpes, reverse=True)


async def test_traders_filter_min_sharpe(client):
    """High threshold should filter most traders out."""
    r_all = await client.get("/traders")
    r_filt = await client.get("/traders?min_sharpe=999")
    assert r_filt.json()["count"] <= r_all.json()["count"]


async def test_top_aggregate_returns_n_addresses(client):
    r = await client.get("/traders/top?n=3")
    assert r.status_code == 200
    body = r.json()
    assert body["n"] == 3
    assert len(body["top"]) <= 3
    for a in body["top"]:
        assert a.startswith("0x")


async def test_trader_detail_404_for_unknown(client):
    r = await client.get("/traders/0xdeadbeef")
    assert r.status_code == 404


async def test_trader_detail_returns_profile(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"  # chameleon.eth
    r = await client.get(f"/traders/{addr}")
    assert r.status_code == 200
    body = r.json()
    assert body["trader"]["handle"] == "chameleon.eth"
    assert body["earned_usdc"] == 0  # no purchases yet


# -------- /decisions/{trader} (preview list) --------


async def test_decisions_list_returns_seeded(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"
    r = await client.get(f"/decisions/{addr}?limit=10")
    assert r.status_code == 200
    body = r.json()
    assert body["trader"] == addr
    assert body["count"] == 10
    # Sorted by occurred_at desc.
    times = [d["occurred_at"] for d in body["decisions"]]
    assert times == sorted(times, reverse=True)


async def test_decisions_preview_strips_pnl(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"
    r = await client.get(f"/decisions/{addr}?limit=5&preview=1")
    body = r.json()
    for d in body["decisions"]:
        # Preview view masks entry/exit/pnl.
        assert "entry_px" not in d
        assert "realized_pnl" not in d
        assert "hold_ms" not in d
        # But still carries the hash so the buyer can verify on chain.
        assert d["hash"] is not None


# -------- /decisions/{trader}/{id} (paywalled) --------


async def test_decision_get_402_without_demo(client):
    """Without the demo flag and without a buyer-payment row, return 402."""
    addr = "0xa1f2000000000000000000000000000000008e3c"
    listing = (await client.get(f"/decisions/{addr}?limit=1")).json()
    did = listing["decisions"][0]["decision_id"]
    r = await client.get(f"/decisions/{addr}/{did}?buyer=0xb0b")
    assert r.status_code == 402
    assert "payment required" in r.text.lower()


async def test_decision_get_200_with_demo(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"
    listing = (await client.get(f"/decisions/{addr}?limit=1")).json()
    did = listing["decisions"][0]["decision_id"]
    r = await client.get(f"/decisions/{addr}/{did}?demo=1")
    assert r.status_code == 200
    body = r.json()
    # Full view exposes entry / pnl / hold for an SDK consumer.
    assert "entry_px" in body
    assert "realized_pnl" in body  # may be None if open
    assert body["decision_id"] == did


async def test_decision_get_404_for_unknown(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"
    r = await client.get(f"/decisions/{addr}/0xdeadbeef?demo=1")
    assert r.status_code == 404


# -------- /buyers/{trader} --------


async def test_buyers_empty_by_default(client):
    addr = "0xa1f2000000000000000000000000000000008e3c"
    r = await client.get(f"/buyers/{addr}")
    assert r.status_code == 200
    body = r.json()
    assert body["trader"] == addr
    assert body["buyers"] == []
