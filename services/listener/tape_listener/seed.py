"""Demo / dev seed — populates traders + a synthetic decision history so the
service can serve a believable demo without any external infra. Pulled from
`plan/design/project/data.js` so the web app and the API agree on names.
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from .db import Decision, Trader, async_session
from .schema import Decision as DecisionSchema
from .schema import Side


SEED_TRADERS: list[dict] = [
    {
        "address": "0xa1f2000000000000000000000000000000008e3c",
        "handle": "chameleon.eth",
        "style": "momentum",
        "focus": "BTC,ETH",
        "verified": True,
        "price_per_decision_usdc": 1.20,
        "accent_color": "#B8794A",
    },
    {
        "address": "0xb7e300000000000000000000000000000001a92",
        "handle": "shadowbook",
        "style": "mean-reversion",
        "focus": "HYPE,SOL",
        "verified": True,
        "price_per_decision_usdc": 1.50,
        "accent_color": "#3F5D4D",
    },
    {
        "address": "0xc2d8000000000000000000000000000000005f17",
        "handle": "perpkid",
        "style": "arbitrage",
        "focus": "ETH,ARB,OP",
        "verified": True,
        "price_per_decision_usdc": 0.85,
        "accent_color": "#7A4A2A",
    },
    {
        "address": "0xd9a400000000000000000000000000000000c081",
        "handle": "the_alchemist",
        "style": "macro",
        "focus": "BTC,AVAX",
        "verified": False,
        "price_per_decision_usdc": 2.00,
        "accent_color": "#8E6A1F",
    },
    {
        "address": "0xe3b70000000000000000000000000000000004d62",
        "handle": "jane.hl",
        "style": "meme-rotation",
        "focus": "DOGE,PEPE,WIF",
        "verified": True,
        "price_per_decision_usdc": 0.45,
        "accent_color": "#B8794A",
    },
    {
        "address": "0xf8c1000000000000000000000000000000009e35",
        "handle": "cracked.dev",
        "style": "liquidations",
        "focus": "ETH,BTC",
        "verified": False,
        "price_per_decision_usdc": 3.50,
        "accent_color": "#3F5D4D",
    },
    {
        "address": "0x4h90000000000000000000000000000000007b18",
        "handle": "midnight",
        "style": "swing",
        "focus": "SOL,JUP",
        "verified": True,
        "price_per_decision_usdc": 0.95,
        "accent_color": "#7A4A2A",
    },
]


SEED_SYMBOLS = [
    "BTC-PERP",
    "ETH-PERP",
    "HYPE-PERP",
    "SOL-PERP",
    "ARB-PERP",
    "AVAX-PERP",
    "DOGE-PERP",
    "PEPE-PERP",
]


async def seed_if_empty() -> None:
    """Idempotent seed — runs at startup if traders table is empty."""
    async with async_session() as s:
        existing = (await s.execute(select(Trader.address))).first()
        if existing:
            return

        for t in SEED_TRADERS:
            s.add(Trader(**t))
        await s.flush()

        rng = random.Random(1313)  # AGORA passphrase, easter egg
        now = datetime.now(timezone.utc)
        for t in SEED_TRADERS:
            for i in range(200):
                ts = now - timedelta(minutes=i * 7 + rng.randint(0, 6))
                side = rng.choice([Side.LONG, Side.SHORT])
                size = rng.uniform(15_000, 480_000)
                lev = rng.choice([2, 3, 4, 5, 6, 8, 10])
                entry = rng.uniform(0.18, 67_500)
                closed = rng.random() < 0.78
                pnl = round(rng.gauss(220, 800), 2) if closed else None
                exit_px = entry * (1 + rng.uniform(-0.04, 0.06)) if closed else None
                hold_ms = rng.randint(60_000, 9 * 3600_000) if closed else None

                schema = DecisionSchema(
                    decision_id=f"seed-{t['address']}-{i}",
                    trader_addr=t["address"],
                    occurred_at=ts,
                    symbol=rng.choice(SEED_SYMBOLS),
                    side=side,
                    size_usd=round(size, 2),
                    leverage=float(lev),
                    entry_px=round(entry, 4),
                    exit_px=round(exit_px, 4) if exit_px else None,
                    realized_pnl=pnl,
                    hold_ms=hold_ms,
                )
                s.add(
                    Decision(
                        decision_id=schema.hex_id(),
                        trader_addr=schema.trader_addr,
                        occurred_at=schema.occurred_at,
                        symbol=schema.symbol,
                        side=schema.side.value,
                        size_usd=schema.size_usd,
                        leverage=schema.leverage,
                        entry_px=schema.entry_px,
                        exit_px=schema.exit_px,
                        realized_pnl=schema.realized_pnl,
                        hold_ms=schema.hold_ms,
                        content_json=schema.to_canonical_json().decode(),
                        content_hash=schema.hex_hash(),
                    )
                )
        await s.commit()
