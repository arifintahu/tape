"""Integration-test fixtures.

These tests stand up the full stack:

* Anvil at :8545     (Arc-equivalent chain — provided by `pnpm infra:up`)
* Postgres at :5432  (also from `pnpm infra:up`)
* Forge deploy       (deploys Tape contracts to Anvil, writes deployments/31337.json)
* Listener subprocess running in chain mode (port 8101 to avoid collision)

Skip cleanly with a clear message if Anvil or Postgres aren't reachable.
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path

import httpx
import pytest

REPO = Path(__file__).resolve().parents[2]
CONTRACTS = REPO / "packages" / "contracts"
LISTENER = REPO / "services" / "listener"
DEPLOYMENTS_FILE = CONTRACTS / "deployments" / "31337.json"

# Anvil's --mnemonic "test test … junk" yields these well-known accounts.
# Account 0 is the deployer (and pinner); 1 is the trader; 2 is the buyer.
ANVIL_KEYS = [
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",  # 0
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",  # 1
    "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",  # 2
]
ANVIL_ADDRS = [
    "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",  # 0
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",  # 1
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",  # 2
]
ANVIL_RPC = "http://localhost:8545"
PG_DSN = "postgresql+asyncpg://tape:tape@localhost:5432/tape"
LISTENER_URL = "http://127.0.0.1:8101"

VENV_PY = (
    LISTENER / ".venv" / "Scripts" / "python.exe"
    if os.name == "nt"
    else LISTENER / ".venv" / "bin" / "python"
)


def _is_open(host: str, port: int) -> bool:
    s = socket.socket()
    s.settimeout(1.5)
    try:
        s.connect((host, port))
        return True
    except Exception:
        return False
    finally:
        s.close()


@pytest.fixture(scope="session", autouse=True)
def require_infra():
    """Hard skip if the docker infra isn't running. Better than mysterious failures."""
    if not _is_open("localhost", 8545):
        pytest.skip("anvil not reachable on :8545 — run `pnpm infra:up`", allow_module_level=False)
    if not _is_open("localhost", 5432):
        pytest.skip("postgres not reachable on :5432 — run `pnpm infra:up`", allow_module_level=False)
    if not VENV_PY.exists():
        pytest.skip(
            f"listener venv missing at {VENV_PY}. Create it with: "
            "`cd services/listener && python -m venv .venv && ./.venv/Scripts/pip install -e .[dev]`",
            allow_module_level=False,
        )


@pytest.fixture(scope="session")
def web3_client():
    """Web3 client against anvil — used by tests for direct chain ops."""
    from web3 import Web3

    w3 = Web3(Web3.HTTPProvider(ANVIL_RPC, request_kwargs={"timeout": 10}))
    assert w3.is_connected(), "web3 cannot connect to anvil"
    return w3


@pytest.fixture(scope="session")
def deployments(web3_client) -> dict:
    """Run `forge script Deploy.s.sol` once per session against anvil.

    Reuses an existing deployment if the addresses still resolve to deployed
    bytecode (anvil keeps state until restart).
    """
    if DEPLOYMENTS_FILE.exists():
        try:
            cached = json.loads(DEPLOYMENTS_FILE.read_text())
            # Cheap sanity: the AccessGate address actually has bytecode.
            if cached.get("AccessGate") and len(
                web3_client.eth.get_code(web3_client.to_checksum_address(cached["AccessGate"]))
            ) > 0:
                return cached
        except Exception:
            pass

    forge = shutil.which("forge") or os.path.expanduser("~/.foundry/bin/forge.exe")
    if not forge or not Path(forge).exists():
        pytest.skip(f"forge not on PATH and not at {forge}. Install foundry.")

    # vm.writeFile in the Deploy script can't create parent dirs.
    DEPLOYMENTS_FILE.parent.mkdir(parents=True, exist_ok=True)

    env = os.environ.copy()
    env["DEPLOYER_PRIVATE_KEY"] = ANVIL_KEYS[0]
    # Force UTF-8 stdout decoding — Foundry emits non-cp1252 bytes on Windows
    # (e.g. the Unicode bullet in its banner) and the default text codec
    # blows up the reader thread otherwise.
    proc = subprocess.run(
        [forge, "script", "script/Deploy.s.sol", "--rpc-url", ANVIL_RPC, "--broadcast"],
        cwd=CONTRACTS,
        env=env,
        capture_output=True,
        encoding="utf-8",
        errors="replace",
        timeout=180,
    )
    if proc.returncode != 0:
        pytest.fail(f"forge deploy failed:\n{proc.stdout}\n{proc.stderr}")

    if not DEPLOYMENTS_FILE.exists():
        pytest.fail(f"deploy ran but {DEPLOYMENTS_FILE} not written")
    return json.loads(DEPLOYMENTS_FILE.read_text())


@pytest.fixture(scope="session")
def reset_db():
    """Truncate the listener's tables on the running postgres so each
    integration session starts clean. Done synchronously via psycopg2 to keep
    setup straightforward."""
    import asyncio

    async def _truncate() -> None:
        # Use sqlalchemy async since asyncpg is already a dep.
        from sqlalchemy import text
        from sqlalchemy.ext.asyncio import create_async_engine

        engine = create_async_engine(PG_DSN)
        async with engine.begin() as conn:
            for tbl in ("access_logs", "payments", "decisions", "traders"):
                await conn.execute(text(f"DROP TABLE IF EXISTS {tbl} CASCADE"))
        await engine.dispose()

    asyncio.run(_truncate())


@pytest.fixture(scope="session")
def listener(deployments, reset_db):
    """Boot the listener in chain mode against the freshly deployed contracts."""
    env = os.environ.copy()
    env.update({
        "DATABASE_URL": PG_DSN,
        "DEMO_MODE": "false",
        # Skip the 1,400-row demo seed: integration tests own their data so
        # the pinner's chain backlog stays tiny.
        "SEED_ON_STARTUP": "false",
        "ARC_RPC_URL": ANVIL_RPC,
        "ARC_CHAIN_ID": "31337",
        "TRADER_REGISTRY_ADDRESS": deployments["TraderRegistry"],
        "PAYMENT_ROUTER_ADDRESS": deployments["PaymentRouter"],
        "DECISION_POINTER_ADDRESS": deployments["DecisionPointer"],
        "ACCESS_GATE_ADDRESS": deployments["AccessGate"],
        "USDC_ADDRESS": deployments["USDC"],
        "LISTENER_HASH_PINNER_KEY": ANVIL_KEYS[0],
        "HL_WHITELIST": "",  # don't even try to talk to Hyperliquid
        "LISTENER_PORT": "8101",
    })

    log_path = REPO / "tests" / "integration" / "_listener.log"
    log_path.parent.mkdir(parents=True, exist_ok=True)
    log_fh = log_path.open("w", encoding="utf-8")
    proc = subprocess.Popen(
        [str(VENV_PY), "-m", "uvicorn", "tape_listener.main:app",
         "--host", "127.0.0.1", "--port", "8101", "--log-level", "warning"],
        cwd=LISTENER,
        env=env,
        stdout=log_fh,
        stderr=subprocess.STDOUT,
    )

    # Wait up to 30s for /health to return 200.
    deadline = time.time() + 30
    last_err: Exception | None = None
    while time.time() < deadline:
        if proc.poll() is not None:
            log_fh.close()
            pytest.fail(f"listener exited prematurely (code {proc.returncode}). Log:\n{log_path.read_text()}")
        try:
            r = httpx.get(f"{LISTENER_URL}/health", timeout=2)
            if r.status_code == 200 and not r.json()["demo_mode"]:
                break
        except Exception as e:  # noqa: BLE001
            last_err = e
        time.sleep(0.5)
    else:
        proc.terminate()
        log_fh.close()
        pytest.fail(f"listener didn't become healthy within 30s. Last error: {last_err}")

    yield LISTENER_URL

    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
    log_fh.close()


# ---- helpers ----


def deployer(web3):
    return web3.eth.account.from_key(ANVIL_KEYS[0])


def trader_account(web3):
    return web3.eth.account.from_key(ANVIL_KEYS[1])


def buyer_account(web3):
    return web3.eth.account.from_key(ANVIL_KEYS[2])


def send_tx(web3, account, fn, *, value: int = 0, gas: int = 500_000) -> dict:
    """Build, sign, send, and wait. Returns the receipt as a dict."""
    tx = fn.build_transaction({
        "from": account.address,
        "nonce": web3.eth.get_transaction_count(account.address),
        "chainId": 31337,
        "gas": gas,
        "maxFeePerGas": web3.eth.gas_price * 2,
        "maxPriorityFeePerGas": web3.eth.gas_price,
        "value": value,
    })
    signed = account.sign_transaction(tx)
    h = web3.eth.send_raw_transaction(signed.raw_transaction)
    receipt = web3.eth.wait_for_transaction_receipt(h, timeout=30)
    return receipt
