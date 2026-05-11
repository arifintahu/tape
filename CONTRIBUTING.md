# Contributing to tape

Tape is a hackathon repo, but we treat it like a small production system —
the layout, tests, and tooling are designed so a contributor can drop in
without spelunking.

## Getting started

```bash
make install        # node + python deps in one shot
make infra-up       # postgres + anvil in docker
make listener       # in another terminal
make web            # in a third
```

Open `http://localhost:3000`. See [`README.md`](README.md) for per-component
detail.

## Repo layout

| Directory | Layer | What lives here |
|---|---|---|
| `packages/contracts/` | on-chain | `TraderRegistry`, `PaymentRouter`, `DecisionPointer`, `AccessGate`, deploy script, fuzz tests |
| `packages/sdk/` | client | `tape-sdk` Python package — `tape.subscribe(...)`, `tape` CLI |
| `services/listener/tape_listener/core/` | pure domain | Decision schema, canonical hashing, ranking math, constants |
| `services/listener/tape_listener/api/` | HTTP | FastAPI routes, middleware, error handlers |
| `services/listener/tape_listener/` (root) | I/O adapters | DB models, chain client, HL websocket, pinner |
| `services/demo/` | tooling | Tabular RL agent + market sim for the demo arc |
| `apps/web/` | UI | Next.js (App Router), 6 design surfaces |
| `tests/integration/` | E2E | Real Postgres + Anvil + listener subprocess |

The **layered listener** is the most important convention: anything in
`core/` is pure (no I/O, no FastAPI), so it can be unit-tested without a
DB and so the dependency direction is always one-way.

## Tests

Every PR runs the full grid:

```bash
make test                    # contracts + listener + sdk + demo (~10s)
make test-integration        # postgres + anvil + listener subprocess (~90s)
make test-all                # both
```

CI in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the same
matrix on every PR plus a Next.js typecheck + build.

## Code style

- **Python**: `ruff check` is canonical; `tape-listener[dev]` installs both ruff and mypy. Tests live next to the code (`services/listener/tests/`, etc.); `tests/integration/` for cross-service.
- **TypeScript**: Next.js's eslint config + `tsc --noEmit`. The web app uses CSS variables (in [`globals.css`](apps/web/src/styles/globals.css)) — extend tokens, don't add raw hex.
- **Solidity**: `forge fmt` for whitespace; OpenZeppelin contracts pinned to `v5.0.2`.

## Adding an API endpoint

1. Add a route in `services/listener/tape_listener/api/routes/<surface>.py`
   (or `api/<surface>.py` for the legacy paths still in transition).
2. Mirror the response shape in
   `apps/web/src/lib/api/schemas.ts` and add a method to
   `apps/web/src/lib/api/client.ts`. Zod validates every response so a
   listener/web skew surfaces as a clear error, not an `undefined`.
3. Add a test in `services/listener/tests/test_api.py` and (if it's a
   chain-touching path) extend `tests/integration/test_e2e.py`.

## Conventions

- `demo_mode=true` is the default everywhere. Live mode requires explicit
  env vars + deployed contracts. Don't add features that *only* work in
  live mode.
- Magic numbers go in `services/listener/tape_listener/core/constants.py`.
  No inline literals for batch sizes, timeouts, gas limits, lookback windows.
- The hash pinned on chain is `keccak256(canonical_json)`. Never reorder a
  field or change a default in `core/schema.py` without a migration plan —
  every existing pin breaks.
- Background workers (pinner, chain-event tail, HL listener) must be
  cancellable from the FastAPI lifespan teardown. Avoid `asyncio.run` from
  within request handlers.

## License

MIT. By contributing, you agree your work is released under the same license.
