"""tape — CLI.

Minimal CLI mirroring the design's quickstart:

    $ tape auth --wallet 0xBuyer...c92F
    $ tape stream 0xA1F2...8e3c --max-per 1.50

The auth subcommand stores nothing — it just prints what the buyer needs to
export (`TAPE_BUYER_PRIVATE_KEY` etc.) so the subscribe path picks it up.
"""

from __future__ import annotations

import argparse
import sys

from . import __version__
from .client import Tape


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="tape", description=f"tape-sdk {__version__}")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub_auth = sub.add_parser("auth", help="Print env vars the SDK needs.")
    sub_auth.add_argument("--wallet", required=True, help="Buyer address (display only).")
    sub_auth.add_argument("--rpc", default="http://localhost:8545")
    sub_auth.add_argument("--allowance", type=float, default=50.0)

    sub_stream = sub.add_parser("stream", help="Stream a trader's decisions.")
    sub_stream.add_argument("trader")
    sub_stream.add_argument("--max-per", type=float, default=2.0)
    sub_stream.add_argument("--limit", type=int, default=10)

    sub_top = sub.add_parser("top", help="List the Sharpe-ranked top N traders.")
    sub_top.add_argument("-n", type=int, default=10)

    args = p.parse_args(argv)

    if args.cmd == "auth":
        print(_auth_block(args.wallet, args.rpc, args.allowance))
        return 0

    if args.cmd == "stream":
        t = Tape()
        s = t.subscribe(args.trader, max_per_query=args.max_per)
        for i, d in enumerate(s):
            print(f"[{d.occurred_at.isoformat()}] {d.side.value:5s} {d.symbol:12s} "
                  f"sz={d.size_usd:>10,.0f} @ {d.entry_px}  −${args.max_per:.2f}")
            if i + 1 >= args.limit:
                break
        print(f"received={s.received_count}  spent=${s.spent_usdc:.2f}")
        return 0

    if args.cmd == "top":
        rows = Tape().list_traders(min_sharpe=0.5, limit=args.n)
        for r in rows[: args.n]:
            print(f"{r['handle'] or r['address'][:10]:24s} sharpe={r['sharpe']:>5}  "
                  f"win={r['win_rate']:>5}%  ${r['pnl_30d']:>10,.0f} pnl/30d")
        return 0

    return 1


def _auth_block(wallet: str, rpc: str, allowance: float) -> str:
    return (
        f"# tape · auth instructions for {wallet}\n"
        f"export TAPE_API_URL=http://localhost:8000\n"
        f"export ARC_RPC_URL={rpc}\n"
        f"export TAPE_BUYER_PRIVATE_KEY=0x...   # paste your private key\n"
        f"export TAPE_BUYER_USDC_ALLOWANCE={allowance}\n"
        f"export TAPE_DEMO_MODE=1               # set to 0 once contracts are deployed\n"
    )


if __name__ == "__main__":
    sys.exit(main())
