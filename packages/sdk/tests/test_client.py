"""SDK client tests — mock the HTTP layer; never hit a real network."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

import httpx
import pytest

# The default Tape() instance uses TAPE_DEMO_MODE=1; force it explicitly so
# tests don't depend on the developer's environment.
os.environ["TAPE_DEMO_MODE"] = "1"
os.environ["TAPE_API_URL"] = "http://test"

from tape.client import DecisionStream, Tape, TapeConfig, _parse_sse  # noqa: E402
from tape.types import Decision, Side  # noqa: E402


def _decision_payload(decision_id: str = "0xabc", trader: str = "0xa1f2") -> dict:
    return {
        "schema_version": 1,
        "decision_id": decision_id,
        "trader_addr": trader,
        "occurred_at": datetime(2026, 5, 12, 14, tzinfo=timezone.utc).isoformat(),
        "symbol": "BTC-PERP",
        "side": "LONG",
        "size_usd": 240_000.0,
        "leverage": 5.0,
        "entry_px": 67_482.5,
    }


# -------- _parse_sse --------


def test_parse_sse_extracts_data_line():
    raw = "id: 1\ndata: " + json.dumps({"x": 1}) + "\n"
    assert _parse_sse(raw) == {"x": 1}


def test_parse_sse_returns_none_for_malformed():
    assert _parse_sse("data: {not valid json") is None
    assert _parse_sse("event: ping\nretry: 5000") is None


# -------- TapeConfig.from_env --------


def test_config_from_env_strips_trailing_slash():
    with patch.dict(os.environ, {"TAPE_API_URL": "http://api/"}):
        cfg = TapeConfig.from_env()
    assert cfg.api_url == "http://api"


def test_config_from_env_demo_default_true():
    with patch.dict(os.environ, {"TAPE_DEMO_MODE": "1"}):
        assert TapeConfig.from_env().demo_mode is True
    with patch.dict(os.environ, {"TAPE_DEMO_MODE": "false"}):
        assert TapeConfig.from_env().demo_mode is False


# -------- Tape.list_traders / trader / aggregate --------


def _mocked_tape(responses: dict[str, dict]) -> Tape:
    """Return a Tape instance with a mocked _http session.

    `responses` maps URL path → JSON body. Used to drive list_traders /
    trader / aggregate without spinning up the listener.
    """
    cfg = TapeConfig(api_url="http://test", demo_mode=True)
    tape = Tape(cfg)

    def fake_get(path, *args, **kwargs):
        # The httpx Client returned from base_url=... gives relative paths.
        body = responses.get(path)
        if body is None:
            return httpx.Response(404, request=httpx.Request("GET", path))
        return httpx.Response(200, json=body, request=httpx.Request("GET", path))

    tape._http.get = MagicMock(side_effect=fake_get)
    return tape


def test_list_traders_passes_filters_through():
    t = _mocked_tape({
        "/traders?min_sharpe=1.5&limit=20": {"traders": [{"address": "0xa", "sharpe": 2.5}]},
    })
    rows = t.list_traders(min_sharpe=1.5, limit=20)
    assert rows == [{"address": "0xa", "sharpe": 2.5}]
    t._http.get.assert_called_with("/traders?min_sharpe=1.5&limit=20")


def test_aggregate_uses_top_endpoint():
    t = _mocked_tape({
        "/traders/top?n=5": {"top": ["0xa", "0xb"], "n": 5},
    })
    stream = t.aggregate("top-5")
    assert isinstance(stream, DecisionStream)
    assert stream.traders == ["0xa", "0xb"]


def test_subscribe_lowercases_address():
    t = _mocked_tape({})
    s = t.subscribe("0xA1F2BEEF")
    assert s.traders == ["0xa1f2beef"]


# -------- Decision validation --------


def test_decision_validates_payload_from_listener():
    """The listener's /decisions/{trader}/{id} response must round-trip."""
    d = Decision.model_validate(_decision_payload())
    assert d.side is Side.LONG
    assert d.size_usd == 240_000.0
    assert d.is_closed is False
