# tape-listener

FastAPI service that does four jobs:

1. **Hyperliquid listener** — tails whitelisted wallets via WS and normalizes fills into the canonical `Decision` schema.
2. **Hash pinner** — keccak256 of canonical JSON gets pinned to `DecisionPointer` on Arc.
3. **Payment / access listener** — watches `PaymentRouter.Split` and `AccessGate.DecisionAccessed` events.
4. **API** — `/decisions`, `/traders`, `/stats`, `/stream/{trader}`, `/buyers/{trader}`.

## Run it

```bash
cd services/listener
python -m venv .venv && source .venv/bin/activate    # POSIX
# .venv\Scripts\Activate.ps1                          # PowerShell
pip install -e ".[dev]"

# demo mode (default): SQLite + seeded data, no chain calls
uvicorn tape_listener.main:app --reload --port 8000

# live mode: edit .env at the repo root, set DEMO_MODE=false + chain config
```

## Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | service + demo flag |
| GET | `/stats` | global metrics for landing page |
| GET | `/traders?min_sharpe=0.5&limit=50` | ranked + filtered |
| GET | `/traders/top?n=10` | aggregate feed addresses |
| GET | `/traders/{address}` | profile + 30d earnings |
| GET | `/decisions/{trader}?preview=1` | ticker-tape preview, no entries |
| GET | `/decisions/{trader}/{id}?buyer=0x..` | paid; 402 unless AccessGate emitted DecisionAccessed |
| GET | `/stream/{trader}?demo=1` | SSE; demo flag bypasses payment check |
| GET | `/buyers/{trader}` | who paid this trader |

## Tests

```bash
pytest services/listener
```

## Demo mode toggle

`DEMO_MODE=true` (default) keeps the listener and chain workers asleep and uses
SQLite + seeded data. Flip to `false` once `.env` has `ARC_RPC_URL`,
`LISTENER_HASH_PINNER_KEY`, and contract addresses populated by
`packages/contracts/script/Deploy.s.sol`.
