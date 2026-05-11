# Integration tests

End-to-end tests that exercise the full Tape stack: contracts deployed on
Anvil, listener service running in chain mode against Postgres, real
on-chain calls from a buyer to `AccessGate`, listener event tail writing
`access_logs`, listener serving the gated decision content.

## Prerequisites

* `docker compose up -d postgres anvil` — these tests skip cleanly if the
  infra isn't running.
* `services/listener/.venv` — created during the unit-test setup (Python 3.13).
* Foundry on `PATH` (or at the default `~/.foundry/bin/forge`).

## Run

```bash
# from the repo root
pnpm test:integration

# or directly
cd services/listener
./.venv/Scripts/python -m pytest ../../tests/integration -v
```

## What's covered

| # | Test | Asserts |
|---|---|---|
| 1 | `test_anvil_chain_id_is_31337` | Anvil reachable, chain id matches compose config |
| 2 | `test_deploy_writes_addresses` | `forge script Deploy.s.sol` produces `deployments/31337.json` |
| 3 | `test_deployed_contracts_have_bytecode` | All 5 addresses have non-empty bytecode (catches stale caches after `compose down -v`) |
| 4 | `test_trader_can_opt_in` | `TraderRegistry.optIn` succeeds + `isActive` flips |
| 5 | `test_listener_health_reflects_chain_mode` | Listener subprocess up at `:8101` and `/health.demo_mode == false` |
| 6 | `test_pinner_writes_hash_on_chain` | Insert one DB row → background pinner pins → `DecisionPointer.verify(...)` is true |
| 7 | `test_full_buyer_flow` | Buyer mint → approve → `AccessGate.requestDecision` → listener tails event → `/decisions/{trader}/{id}` returns 200 with full content |
| 8 | `test_unauthorized_buyer_still_blocked` | A different `buyer` address still gets 402 |

## How to debug a failure

* `tests/integration/_listener.log` — stdout+stderr of the listener subprocess for the most recent run.
* `docker compose logs anvil` — every `eth_*` call the test made.
* `psql -h localhost -U tape -d tape -c "select * from access_logs"` — observe what the listener actually recorded.
* Re-running the suite reuses the existing deploy (anvil keeps state until restart). To force a fresh deploy: `rm packages/contracts/deployments/31337.json` then `docker compose restart anvil`.
