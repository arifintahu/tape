from datetime import datetime, timezone

from tape.types import Decision, Side


def test_decision_round_trips_open_position():
    raw = {
        "decision_id": "0xdeadbeef",
        "trader_addr": "0xa1f2",
        "occurred_at": "2026-05-12T14:32:08+00:00",
        "symbol": "BTC-PERP",
        "side": "LONG",
        "size_usd": 240_000.0,
        "leverage": 5.0,
        "entry_px": 67_482.5,
    }
    d = Decision.model_validate(raw)
    assert d.side == Side.LONG
    assert d.is_closed is False
    assert d.time_to_exit is None


def test_closed_position_exposes_pnl_and_hold():
    d = Decision(
        decision_id="x",
        trader_addr="0xa1f2",
        occurred_at=datetime(2026, 5, 12, tzinfo=timezone.utc),
        symbol="ETH-PERP",
        side=Side.LONG,
        size_usd=100_000.0,
        leverage=3.0,
        exit_px=3900.0,
        realized_pnl=420.5,
        hold_ms=4 * 3_600_000,
    )
    assert d.is_closed
    assert d.time_to_exit == 4 * 3600.0
