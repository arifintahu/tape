"""Verify (and rank) a candidate Hyperliquid whitelist.

Reads addresses from stdin, a CSV, or `HL_WHITELIST` env, hits Hyperliquid's
public `info` endpoint for each, and prints a report you can copy straight
into `.env`.

Usage::

    # Interactive: paste addresses one per line, end with Ctrl-D / Ctrl-Z
    python -m scripts.verify_whitelist

    # From a file (one address per line, blank lines + # comments OK)
    python -m scripts.verify_whitelist plan/hl-whitelist-candidates.md

    # From the existing .env
    python -m scripts.verify_whitelist --env

Output is two-part:

  1. A scorecard sorted by 30-day notional volume (descending) — the listener
     wants high-activity wallets, since dead addresses produce no decisions.
  2. A drop-in `HL_WHITELIST=...` line containing the active subset (top 10),
     ready to paste into `.env`.

Why volume not PnL: a 100% win-rate wallet that traded twice last month is
useless to a buyer agent. Tape's value comes from action density.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

API = "https://api.hyperliquid.xyz/info"
ADDR_RE = re.compile(r"0x[0-9a-fA-F]{40}")


@dataclass
class Stats:
    address: str
    account_value: float
    total_ntl_pos: float
    open_positions: int
    pnl_30d: float
    vol_30d: float
    fills_30d: int
    error: str | None = None


def _candidates_from_text(blob: str) -> list[str]:
    seen: dict[str, None] = {}
    for m in ADDR_RE.finditer(blob):
        seen.setdefault(m.group(0).lower(), None)
    return list(seen.keys())


def _candidates_from_args(args: argparse.Namespace) -> list[str]:
    if args.env:
        env_path = Path(__file__).resolve().parents[3] / ".env"
        if not env_path.exists():
            sys.exit(f"no .env at {env_path}")
        return _candidates_from_text(env_path.read_text())
    if args.input:
        return _candidates_from_text(Path(args.input).read_text())
    if not sys.stdin.isatty():
        return _candidates_from_text(sys.stdin.read())
    print("paste addresses (one per line, Ctrl-D / Ctrl-Z + Enter to finish):", file=sys.stderr)
    return _candidates_from_text(sys.stdin.read())


def _fetch(client: httpx.Client, body: dict) -> dict | list:
    r = client.post(API, json=body, timeout=10.0)
    r.raise_for_status()
    return r.json()


def _stats_for(client: httpx.Client, addr: str) -> Stats:
    try:
        ch = _fetch(client, {"type": "clearinghouseState", "user": addr})
        # Volume / PnL: portfolio returns [[period, {accountValueHistory, pnlHistory, vlm}]]
        port = _fetch(client, {"type": "portfolio", "user": addr})
        port_map = {p[0]: p[1] for p in port} if isinstance(port, list) else {}
        m30 = port_map.get("month") or {}
        pnl_hist = m30.get("pnlHistory") or []
        pnl_30d = float(pnl_hist[-1][1]) - float(pnl_hist[0][1]) if len(pnl_hist) >= 2 else 0.0
        vol_30d = float(m30.get("vlm") or 0)

        # Recent fill count = density signal
        since_ms = int((time.time() - 30 * 86400) * 1000)
        fills = _fetch(
            client,
            {"type": "userFillsByTime", "user": addr, "startTime": since_ms},
        )
        fills_30d = len(fills) if isinstance(fills, list) else 0

        return Stats(
            address=addr,
            account_value=float(ch.get("marginSummary", {}).get("accountValue") or 0),
            total_ntl_pos=float(ch.get("marginSummary", {}).get("totalNtlPos") or 0),
            open_positions=len(ch.get("assetPositions") or []),
            pnl_30d=pnl_30d,
            vol_30d=vol_30d,
            fills_30d=fills_30d,
        )
    except httpx.HTTPError as e:
        return Stats(addr, 0, 0, 0, 0, 0, 0, error=str(e))
    except Exception as e:  # noqa: BLE001
        return Stats(addr, 0, 0, 0, 0, 0, 0, error=repr(e))


def _fmt_usd(n: float) -> str:
    if abs(n) >= 1e9:
        return f"${n / 1e9:>7.2f}B"
    if abs(n) >= 1e6:
        return f"${n / 1e6:>7.2f}M"
    if abs(n) >= 1e3:
        return f"${n / 1e3:>7.1f}k"
    return f"${n:>7.2f} "


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("input", nargs="?", help="file with candidate addresses (one per line, or anywhere in the text)")
    p.add_argument("--env", action="store_true", help="read addresses from <repo>/.env (HL_WHITELIST etc.)")
    p.add_argument("--top", type=int, default=10, help="how many to emit in the HL_WHITELIST line")
    p.add_argument("--min-fills", type=int, default=20, help="minimum 30d fill count to count as 'active'")
    args = p.parse_args(argv)

    addrs = _candidates_from_args(args)
    if not addrs:
        sys.exit("no 0x… addresses found in input")

    print(f"  resolving {len(addrs)} addresses against {API}…", file=sys.stderr)
    rows: list[Stats] = []
    with httpx.Client() as client:
        for a in addrs:
            rows.append(_stats_for(client, a))

    # ---- scorecard ----
    rows.sort(key=lambda r: r.vol_30d, reverse=True)
    print(f"\n  {'address':<44} {'account':>10} {'30d vol':>10} {'30d pnl':>10} {'fills':>7} {'open':>5}")
    print("  " + "-" * 92)
    active: list[Stats] = []
    for r in rows:
        if r.error:
            print(f"  {r.address:<44} ERROR: {r.error[:70]}")
            continue
        marker = "  "
        if r.fills_30d >= args.min_fills and r.account_value > 0:
            marker = "+ "
            active.append(r)
        print(
            f"{marker}{r.address:<44} "
            f"{_fmt_usd(r.account_value):>10} {_fmt_usd(r.vol_30d):>10} "
            f"{_fmt_usd(r.pnl_30d):>10} {r.fills_30d:>7d} {r.open_positions:>5d}"
        )

    # ---- env line ----
    top = active[: args.top]
    if top:
        line = "HL_WHITELIST=" + ",".join(r.address for r in top)
        print(f"\n  active subset (>= {args.min_fills} fills/30d, top {len(top)}):")
        print(f"\n{line}\n")
    else:
        print("\n  no candidates met the activity threshold — try --min-fills 0 to see them all")
    return 0


if __name__ == "__main__":
    sys.exit(main())
