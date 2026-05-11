"""Runtime configuration.

All knobs are env-driven and validated by pydantic at startup so a misconfigured
deploy fails loudly instead of misbehaving in production. The `.env` at the
repo root is the single source of truth in dev; in production we expect each
variable to be set explicitly by the orchestrator.
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ---- HTTP server ----
    listener_host: str = "0.0.0.0"
    listener_port: int = Field(default=8000, ge=1, le=65535)

    # ---- Database ----
    # Default to local SQLite so the listener boots with zero infra; switch to
    # Postgres in prod by overriding DATABASE_URL.
    database_url: str = "sqlite+aiosqlite:///./data/tape.db"
    database_pool_size: int = Field(default=5, ge=1)
    database_pool_overflow: int = Field(default=10, ge=0)

    # ---- Hyperliquid ----
    hl_ws_url: str = "wss://api.hyperliquid.xyz/ws"
    hl_info_url: str = "https://api.hyperliquid.xyz/info"
    hl_whitelist: str = ""  # comma-separated 0x… addresses

    # ---- Arc / chain ----
    arc_rpc_url: str = "http://localhost:8545"
    arc_chain_id: int = 31337
    trader_registry_address: str = ""
    payment_router_address: str = ""
    decision_pointer_address: str = ""
    access_gate_address: str = ""
    usdc_address: str = ""
    listener_hash_pinner_key: str = ""  # 0x-prefixed; signs DecisionPointer.pin(...)

    # ---- Modes ----
    demo_mode: bool = Field(default=True, description="If true, use seed data + skip chain.")
    seed_on_startup: bool = Field(default=True, description="Run seed_if_empty on lifespan start.")

    # ---- Observability ----
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = Field(default="INFO")
    log_format: Literal["json", "console"] = Field(
        default="console", description="Switch to 'json' for production log aggregation."
    )

    # ---- HTTP / CORS / safety ----
    cors_origins: str = Field(
        default="*",
        description=(
            "Comma-separated allowed origins, or '*' for hackathon-mode. Lock this "
            "down before exposing the listener to the public internet."
        ),
    )

    # ---- Derived ----

    @property
    def whitelist_addrs(self) -> list[str]:
        return [a.strip().lower() for a in self.hl_whitelist.split(",") if a.strip()]

    @property
    def cors_origin_list(self) -> list[str]:
        v = self.cors_origins.strip()
        if v in ("", "*"):
            return ["*"]
        return [o.strip() for o in v.split(",") if o.strip()]

    @field_validator("listener_hash_pinner_key")
    @classmethod
    def _check_hex(cls, v: str) -> str:
        if v and not v.startswith("0x"):
            raise ValueError("listener_hash_pinner_key must be 0x-prefixed hex if set")
        if v and len(v) not in (66,):  # 0x + 64 hex chars
            raise ValueError(f"listener_hash_pinner_key must be 32 bytes; got {len(v)} chars")
        return v


settings = Settings()
