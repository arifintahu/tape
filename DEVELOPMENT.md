# Development guide

Everything you need to run, test, deploy, and debug Tape that doesn't fit in
the README.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | ≥ 20 | for the web app + workspace tooling |
| pnpm | ≥ 9 | the monorepo's package manager |
| Python | ≥ 3.11 | listener + SDK + demo (3.13 verified) |
| Foundry | ≥ 1.7 | only needed if you build / deploy contracts |
| Docker | ≥ 24 | only needed for the postgres + anvil quickstart |

The repo has been booted end-to-end on **Windows 11 + Git Bash**. POSIX paths
in the listener config (`sqlite+aiosqlite:///./data/tape.db`) work on both
Windows and Linux. The `.venv` activation paths differ — `.venv/Scripts/`
on Windows, `.venv/bin/` on POSIX.

---

## Run individual components

### Canonical commands (cross-platform)

```bash
pnpm run setup                # one-time · pnpm install + python venv + editable installs
pnpm run infra:up             # postgres + anvil in docker
pnpm run dev:listener         # FastAPI :8000  (uses services/listener/.venv)
pnpm run dev:web              # Next.js :3000
pnpm run rl-demo              # writes services/demo/artifacts/
```

`pnpm run dev:listener -- --port 8001` forwards the flag to uvicorn.
`pnpm run rl-demo -- --tape --trader 0x…` forwards through to `tape_demo.run`.

A [Makefile](Makefile) wraps the same commands for POSIX users with `make`
installed — see the alias table at the bottom of this section.

### Just the web app (no backend)

The web app falls back to bundled seed data when the listener isn't reachable.

```bash
pnpm install
pnpm run dev:web              # http://localhost:3000
```

### Just the listener (SQLite, no infra)

```bash
pnpm run setup:py             # creates services/listener/.venv on first run
pnpm run dev:listener         # http://localhost:8000  · Swagger at /docs
```

The listener seeds a SQLite DB at `services/listener/data/tape.db` with
7 traders × 200 decisions on first boot.

### The Python SDK against a running listener

```bash
# the SDK is editable-installed by pnpm run setup; use the listener venv directly:
services/listener/.venv/Scripts/python packages/sdk/examples/quickstart.py    # Windows
services/listener/.venv/bin/python      packages/sdk/examples/quickstart.py    # POSIX

# or use the `tape` CLI it shipped with:
services/listener/.venv/Scripts/tape top -n 10
services/listener/.venv/Scripts/tape stream 0xa1f2000000000000000000000000000000008e3c --max-per 1.50
```

### The RL demo

```bash
pnpm run rl-demo                                  # synthetic supervisor (no listener needed)
pnpm run rl-demo -- --tape \                      # pulls real Tape decisions
  --trader 0xa1f2000000000000000000000000000000008e3c
# → services/demo/artifacts/equity.png + metrics.txt + run.json
```

Latest verified run: **Sharpe +1.82, win-rate +21.1pp, drawdown reduction 19.9pp, equity ratio 3.27×**.

### Make alias table

| pnpm | make |
|---|---|
| `pnpm run setup` | `make install` |
| `pnpm run infra:up` | `make infra-up` |
| `pnpm run dev:listener` | `make listener` |
| `pnpm run dev:web` | `make web` |
| `pnpm run rl-demo` | `make rl-demo` |
| `pnpm run test` | `make test` |
| `pnpm run test:integration` | `make test-integration` |

### Docker — full stack in containers

```bash
docker compose up -d                # postgres + anvil + listener + web
docker compose ps                   # everything healthy?
docker compose logs -f listener     # tail one service
docker compose down -v              # stop and wipe the postgres volume
```

| Service | URL inside network | URL on host |
|---|---|---|
| postgres | `postgres:5432` | `localhost:5432` (`tape` / `tape` / `tape`) |
| anvil | `anvil:8545` | `localhost:8545` (chain id 31337, mnemonic: `test test … junk`) |
| listener | `listener:8000` | `localhost:8000` (FastAPI; `/docs` for Swagger) |
| web | `web:3000` | `localhost:3000` |

Use `pnpm run infra:up` for the lighter "just postgres + anvil" path when
you want to run the apps locally with `pnpm run dev:listener` /
`pnpm run dev:web`.

---

## Run the tests

The full grid — **83 tests, ~90s wall-clock**:

```bash
pnpm run test:contracts     # Foundry · 15 tests · ~21ms (incl. 256-run fuzz)
pnpm run test:listener      # FastAPI + ranking + canonical hash · 37 tests · ~3s
pnpm run test:sdk           # SDK types + client + SSE parser · 10 tests · ~2s
pnpm run test:demo          # RL agent + market invariants · 13 tests · ~1s
pnpm run test:integration   # E2E on real postgres + anvil + contracts · 8 tests · ~1m 25s
pnpm run test               # all unit suites (no infra needed)
pnpm run test:all           # everything, including integration
```

### One-time setup before any suite

```bash
pnpm run setup             # node + python deps in one shot

# Foundry deps (only needed for the contracts suite)
cd packages/contracts
forge install foundry-rs/forge-std@v1.9.4 OpenZeppelin/openzeppelin-contracts@v5.0.2
```

### Integration tests (the headline)

The integration suite is the most reassuring thing to run — it boots real
Postgres + Anvil, deploys the contracts, runs the listener in chain mode,
has a trader opt in via `TraderRegistry`, watches the pinner write a hash
to `DecisionPointer`, has a buyer mint + approve USDC and call
`AccessGate.requestDecision`, and asserts the listener tails the event and
serves the gated decision content over HTTP.

```bash
pnpm run infra:up           # postgres + anvil
pnpm run test:integration   # 8 tests, ~1m 25s
```

Test logs go to `tests/integration/_listener.log` for debugging; see
[`tests/integration/README.md`](tests/integration/README.md) for the per-test
matrix.

---

## Live mode (Arc testnet)

```bash
# 1. Deploy contracts (Foundry 1.7+)
cd packages/contracts
forge install foundry-rs/forge-std@v1.9.4 OpenZeppelin/openzeppelin-contracts@v5.0.2
forge test -vv
DEPLOYER_PRIVATE_KEY=0x... forge script script/Deploy.s.sol \
  --rpc-url $ARC_RPC_URL --broadcast --verify
# → writes packages/contracts/deployments/<chainId>.json
```

```bash
# 2. Wire the addresses into .env at the repo root (see .env.example).
#    Flip DEMO_MODE=false on the listener and TAPE_DEMO_MODE=0 on the SDK.
#    Set HL_WHITELIST to your curated trader picks (services/listener/scripts/verify_whitelist.py helps).
#    Set LISTENER_HASH_PINNER_KEY to the pinner's funded private key.
```

```bash
# 3. Restart the listener — it will:
#    - subscribe to whitelisted HL wallets via WebSocket
#    - pin each decision's keccak256 to DecisionPointer on chain
#    - tail PaymentRouter.Split + AccessGate.DecisionAccessed events
pnpm run dev:listener
```

The integration suite already exercises every step of this flow against
local Anvil — once you have `ARC_RPC_URL` populated, the same code paths
run unchanged against real Arc.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `pnpm: command not found` | npm install global pnpm missing | `npm install -g pnpm@9` |
| listener exits with `Package 'tape-listener' requires Python >= 3.11` | venv is on 3.10 | recreate `.venv` with `python3.13 -m venv .venv` |
| `(asyncpg) can't subtract offset-naive and offset-aware datetimes` | Postgres column missing `timestamptz` | already fixed (`db.py` uses `TZDateTime = DateTime(timezone=True)`) — pull latest |
| `forge: command not found` | Foundry not on PATH | `curl -L https://foundry.paradigm.xyz \| bash && foundryup` then `export PATH=~/.foundry/bin:$PATH` |
| Integration test `KeyError('anonymous')` | running an old `chain.py` | every event ABI now has `"anonymous": false` — pull latest |
| Pinner errors `replacement transaction underpriced` | old `chain.py` reusing nonce | already fixed — pin uses `pending` nonce + `wait_for_transaction_receipt` |
| Pinner errors `pin reverted: ... AlreadyPinned` after restart | listener crashed mid-pin previously | already fixed — `chain.pin_decision_idempotent` pre-checks `isPinned` |
| Web port 3000 already in use | stale node process | `netstat -ano \| findstr 3000` then `taskkill /F /PID <pid>` (Windows) |
| `httpx.ReadTimeout` on integration's buyer-flow | event-loop contention with pinner under Windows | already de-flaked — per-call timeout is 15s, total deadline 30s |
| Docker compose `image pull denied` for foundry | rate-limit | `docker logout ghcr.io && docker pull ghcr.io/foundry-rs/foundry:latest` |
| Listener `/healthz/ready` returns 503 with `chain.error` | `ARC_RPC_URL` unreachable or wrong | check `pnpm run infra:up` is running and `ARC_RPC_URL` matches; in demo mode the chain check is skipped entirely |
| `make: command not found` | Windows machine without GNU Make | use the `pnpm run …` equivalents — they do the same thing and work on every OS |

---

## Listener architecture (layered)

```text
services/listener/tape_listener/
├── core/                  ← pure domain · no I/O · no FastAPI imports
│   ├── schema.py          ← Decision · Side · canonical hash
│   ├── ranking.py         ← sharpe / rank_by_sharpe / apply_filters / aggregate_top_n
│   └── constants.py       ← every magic number (batch sizes, gas, lookback, debounce)
├── api/                   ← HTTP layer
│   ├── errors.py          ← RFC 7807 problem+json handlers
│   ├── middleware.py      ← request_id + access-log middleware
│   ├── health.py          ← /healthz/live · /healthz/ready · /health (legacy)
│   ├── traders.py · decisions.py · stats.py
├── logging.py             ← structlog · console in dev, JSON in prod
├── config.py              ← validated env (LOG_FORMAT, CORS_ORIGINS, …)
├── schema.py · ranking.py ← compat shims that re-export from core/
└── main.py                ← lifespan + middleware/error wiring + service catalogue
```

Anything in `core/` is safe to import from anywhere without triggering DB
or web3 boot. Tests in `services/listener/tests/` exercise the API in
process via `httpx.ASGITransport`.

---

## Hyperliquid whitelist tooling

```bash
# Validate or rank a candidate list
cd services/listener
./.venv/Scripts/python -m scripts.verify_whitelist ../../plan/hl-whitelist-candidates.md

# Or paste addresses one per line
echo "0x010461c14e146ac35fe42271bdc1134ee31c703a" | \
  ./.venv/Scripts/python -m scripts.verify_whitelist
```

The verifier ranks by 30-day notional volume (Tape needs *active* wallets,
not just profitable ones) and emits a drop-in `HL_WHITELIST=…` line for
`.env`. See `services/listener/scripts/verify_whitelist.py` and the workflow
doc at `plan/hl-whitelist-candidates.md` (local-only).

---

## What's in / out for the hackathon

In scope and built:

* `TraderRegistry` · `PaymentRouter` · `DecisionPointer` · `AccessGate` — Solidity, fuzz-tested 90/10 split, deployable via `forge script Deploy`.
* HL listener — canonical Decision schema, deterministic keccak256 hash, idempotent persistence, exponential reconnect.
* Hash pinner — micro-batched, idempotent against `AlreadyPinned`, runs as a background task in the FastAPI lifespan.
* Public API — `/traders` (Sharpe-ranked), `/traders/top` (aggregate feed), `/decisions/{trader}/{id}` (paywalled, 402 without an on-chain payment), `/stream/{trader}` (SSE), `/buyers/{trader}` (dashboard), `/healthz/live`, `/healthz/ready`.
* Python SDK — `tape.subscribe`, `tape.basket`, `tape.aggregate`, full `Decision` model, USDC programmable allowance, `tape` CLI.
* Web — six surfaces from the design: landing · marketplace · trader dashboard · SDK docs · on-chain receipt · RL-lift demo. RainbowKit wallet connect. Zod-validated API client. CSS variables 1:1 with `plan/design/project/styles.css`.
* RL demo — produces equity curves, Sharpe / win-rate / drawdown comparison, JSON output for the demo video script.
* 83-test suite covering the contracts, listener, SDK, RL demo, and an E2E integration loop on Postgres + Anvil.

Out of scope by design:

* Token, governance, cross-chain, encryption layer, decentralized storage, HL leaderboard scraping, CEX integrations.

What's left for you (manual / account-bound):

* Fund an Arc testnet wallet · curate the HL whitelist (`services/listener/scripts/verify_whitelist.py` helps) · deploy contracts (`forge script script/Deploy.s.sol`) · publish `tape-sdk` to TestPyPI · record the demo video · submit to the hackathon platform.

---

## How to add an endpoint without breaking tests

1. Route in `services/listener/tape_listener/api/<surface>.py`.
2. Mirror response shape in `apps/web/src/lib/api/schemas.ts`; add a method
   to `apps/web/src/lib/api/client.ts`. Zod validates every response so a
   listener / web skew surfaces as a clear error, not an `undefined`.
3. Test in `services/listener/tests/test_api.py`. If it touches chain,
   extend `tests/integration/test_e2e.py` too.
4. `make test-listener test-integration`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the broader convention list.
