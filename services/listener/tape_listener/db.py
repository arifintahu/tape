"""SQLAlchemy async models + session helpers.

Schema mirrors `plan/PLAN.md`:
  - `traders`         : whitelist + profile cache
  - `decisions`       : one row per captured Decision (hash-addressable)
  - `payments`        : observed PaymentRouter.Split events
  - `access_logs`     : observed AccessGate.DecisionAccessed events (= "who paid for what")
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)


# Postgres rejects naive timestamps in `timestamptz` columns and vice versa.
# SQLite ignores the flag entirely. Using `timezone=True` everywhere keeps the
# seed (which emits tz-aware UTC datetimes) compatible with both backends.
TZDateTime = DateTime(timezone=True)
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from .config import settings


class Base(DeclarativeBase):
    pass


class Trader(Base):
    __tablename__ = "traders"

    address: Mapped[str] = mapped_column(String(64), primary_key=True)
    handle: Mapped[str | None] = mapped_column(String(128), nullable=True)
    style: Mapped[str | None] = mapped_column(String(64), nullable=True)
    focus: Mapped[str | None] = mapped_column(String(128), nullable=True)  # comma-sep
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    price_per_decision_usdc: Mapped[float] = mapped_column(Float, default=1.20)
    accent_color: Mapped[str | None] = mapped_column(String(16), nullable=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime, server_default=func.now())

    decisions: Mapped[list[Decision]] = relationship(back_populates="trader", lazy="selectin")


class Decision(Base):
    __tablename__ = "decisions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    decision_id: Mapped[str] = mapped_column(String(80), index=True)  # bytes32 hex
    trader_addr: Mapped[str] = mapped_column(
        String(64), ForeignKey("traders.address"), index=True
    )
    occurred_at: Mapped[datetime] = mapped_column(TZDateTime, index=True)
    symbol: Mapped[str] = mapped_column(String(32))
    side: Mapped[str] = mapped_column(String(8))
    size_usd: Mapped[float] = mapped_column(Float)
    leverage: Mapped[float] = mapped_column(Float)
    entry_px: Mapped[float | None] = mapped_column(Float, nullable=True)
    exit_px: Mapped[float | None] = mapped_column(Float, nullable=True)
    realized_pnl: Mapped[float | None] = mapped_column(Float, nullable=True)
    hold_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    content_json: Mapped[str] = mapped_column(Text)
    content_hash: Mapped[str] = mapped_column(String(80), index=True)
    pinned_tx: Mapped[str | None] = mapped_column(String(80), nullable=True)
    pinned_at: Mapped[datetime | None] = mapped_column(TZDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(TZDateTime, server_default=func.now())

    trader: Mapped[Trader] = relationship(back_populates="decisions")

    __table_args__ = (Index("ix_dec_trader_time", "trader_addr", "occurred_at"),)


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tx_hash: Mapped[str] = mapped_column(String(80), index=True)
    block_number: Mapped[int] = mapped_column(Integer, index=True)
    buyer: Mapped[str] = mapped_column(String(64), index=True)
    trader_addr: Mapped[str] = mapped_column(String(64), index=True)
    decision_id: Mapped[str] = mapped_column(String(80), index=True)
    total_usdc: Mapped[float] = mapped_column(Numeric(20, 6))
    trader_share: Mapped[float] = mapped_column(Numeric(20, 6))
    protocol_share: Mapped[float] = mapped_column(Numeric(20, 6))
    created_at: Mapped[datetime] = mapped_column(TZDateTime, server_default=func.now())


class AccessLog(Base):
    """One row per fulfilled query — feeds the trader dashboard 'who's buying'."""

    __tablename__ = "access_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    buyer: Mapped[str] = mapped_column(String(64), index=True)
    trader_addr: Mapped[str] = mapped_column(String(64), index=True)
    decision_id: Mapped[str] = mapped_column(String(80), index=True)
    tier: Mapped[int] = mapped_column(Integer, default=0)
    price_usdc: Mapped[float] = mapped_column(Numeric(20, 6))
    served_at: Mapped[datetime] = mapped_column(TZDateTime, server_default=func.now())


# ---- engine / session ----

_engine = create_async_engine(settings.database_url, future=True, pool_pre_ping=True)
async_session: async_sessionmaker[AsyncSession] = async_sessionmaker(
    _engine, expire_on_commit=False
)


async def init_db() -> None:
    """Create tables (idempotent)."""
    async with _engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@asynccontextmanager
async def session_scope() -> AsyncIterator[AsyncSession]:
    async with async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
