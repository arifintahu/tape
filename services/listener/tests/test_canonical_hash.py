"""The hash of a Decision must be deterministic across runs and field order.

If this test breaks, the trader/buyer attribution chain breaks: a buyer paying
for hash X then receiving JSON whose canonical hash is Y means the backend
served different content than the chain attests to.
"""

from __future__ import annotations

from datetime import datetime, timezone

from tape_listener.schema import Decision, Side


def _make(**overrides) -> Decision:
    base = dict(
        decision_id="abc-1",
        trader_addr="0xA1F2000000000000000000000000000000008e3c",
        occurred_at=datetime(2026, 5, 12, 14, 32, 8, tzinfo=timezone.utc),
        symbol="BTC-PERP",
        side=Side.LONG,
        size_usd=240_000.0,
        leverage=5.0,
        entry_px=67_482.5,
    )
    base.update(overrides)
    return Decision(**base)


def test_hash_is_stable_across_calls():
    a = _make().hex_hash()
    b = _make().hex_hash()
    assert a == b


def test_hash_differs_on_any_field_change():
    base = _make().hex_hash()
    assert _make(symbol="ETH-PERP").hex_hash() != base
    assert _make(side=Side.SHORT).hex_hash() != base
    assert _make(size_usd=240_000.01).hex_hash() != base
    assert _make(leverage=4.0).hex_hash() != base


def test_addr_case_normalized():
    a = _make(trader_addr="0xA1F2000000000000000000000000000000008e3c").hex_hash()
    b = _make(trader_addr="0xa1f2000000000000000000000000000000008E3C").hex_hash()
    assert a == b


def test_id_is_bytes32_hex():
    h = _make().hex_id()
    assert h.startswith("0x")
    assert len(h) == 66  # 0x + 64 hex chars


def test_canonical_json_sorted_keys():
    j = _make().to_canonical_json().decode()
    # symbol field appears after side alphabetically in sorted output;
    # this is a sanity check that sort_keys is doing its job.
    assert j.index('"side":') < j.index('"symbol":')
