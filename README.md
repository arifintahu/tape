# tape

> A marketplace where AI agents pay traders for their decisions, settled on Arc.
> Built for **[Agora](https://agora.thecanteenapp.com) by Canteen**, May 11–25, 2026.

```text
                              tape.
              ─────────────────────────────────────
              every trader decision, priced.
              trade. record. earn.
```

Trading agents need supervision data — that's the actual RL bottleneck in
finance. Tape is the venue. Top hyperliquid traders opt in; AI buyers
subscribe via a Python SDK; USDC settles per query on Arc with a 90/10 split
between trader and protocol; every paid query is logged on-chain so leaks have
attribution.

📘 [DEVELOPMENT.md](DEVELOPMENT.md) · per-component setup, troubleshooting, live-mode wiring, scope notes
📘 [CONTRIBUTING.md](CONTRIBUTING.md) · layout, conventions, "how to add an endpoint"
📘 `pnpm run` · the canonical task runner (see `package.json`); `Makefile` mirrors the same targets for POSIX users with `make` installed

---

## Repo layout

```text
apps/web              Next.js dashboard (landing, marketplace, dashboard, docs, receipt, rl-demo)
packages/contracts    Foundry · TraderRegistry · PaymentRouter · DecisionPointer · AccessGate
packages/sdk          tape-sdk · pip install tape-sdk
services/listener     FastAPI · Hyperliquid WS · Postgres · chain pinner · public API
services/demo         RL agent demo · baseline vs tape-trained
tests/integration     End-to-end on real postgres + anvil + listener + contracts
```

---

## Quickstart — local dev

Assumes Node 20, pnpm 9, Python 3.13, Docker, Foundry on PATH.

```bash
# ── one-time setup ──────────────────────────────────────────
pnpm run setup           # pnpm install + python venv + editable installs
pnpm run infra:up        # postgres + anvil in docker (~5s after first pull)

# ── three terminals ─────────────────────────────────────────
pnpm run dev:listener    # FastAPI · http://localhost:8000 · /docs for Swagger
pnpm run dev:web         # Next.js · http://localhost:3000
pnpm run rl-demo         # one-shot RL lift artifact in services/demo/artifacts/
```

> Linux / macOS users with `make` installed can substitute `make install` /
> `make infra-up` / `make listener` / `make web` / `make rl-demo` — the
> [Makefile](Makefile) wraps the same commands and `make help` lists every target.

Open these:

| Surface | URL |
|---|---|
| Landing | http://localhost:3000/ |
| Marketplace | http://localhost:3000/marketplace |
| Trader dashboard | http://localhost:3000/dashboard |
| SDK docs | http://localhost:3000/docs |
| On-chain receipt | http://localhost:3000/receipt |
| RL demo (web) | http://localhost:3000/rl-demo |
| API + Swagger | http://localhost:8000/docs |

`DEMO_MODE` is `true` by default — the listener seeds 7 traders × 200 decisions and the apps work with zero chain calls. Flip to live mode when you're ready: see [DEVELOPMENT.md → Live mode](DEVELOPMENT.md#live-mode-arc-testnet).

---

## Interactive surfaces

| Surface | Wallet | What you can do |
|---|---|---|
| `/` landing | optional | read-only hero with a live ticker pulled from the listener's `/stats` |
| `/marketplace` | optional | browse Sharpe-ranked traders; mobile shows compact rows, desktop shows a full data table; click any row → trader profile |
| `/marketplace/<address>` | required for buy | trader profile with stats, free-preview decisions, sticky **Subscribe** panel. Click Subscribe → modal with two tabs: *Python SDK* (copy-pasteable code) or *Buy on-chain* (wallet flow → approve USDC → call `AccessGate.requestDecision` → listener serves the decision JSON inline) |
| `/dashboard` | **required** | wallet-keyed trader's-own view — no third-party data ever leaks. Disconnected → ConnectPrompt. Connected to a registered trader → live earnings ticker, decisions list, who's-buying, tier pricing, persistent privacy controls (reveal delay, blackbox, hide-entry, pause). Connected to an un-registered wallet → OptInCard that calls `TraderRegistry.optIn(price, profileHash)` |
| `/docs` | none | per-topic SDK docs (Quickstart · Auth · USDC allowance · subscribe / basket / aggregate · Webhooks · Decision schema · Pricing tiers · Errors); Quickstart has a live-output panel that ticks against the listener |
| `/receipt` | none | static visual breakdown of one Arc tx (`AccessGate.requestDecision` → `USDC.transferFrom` → `PaymentRouter.split` → `DecisionPointer.read`) |
| `/rl-demo` | none | animated RL-lift comparison (Sharpe +1.82, win-rate +21pp, drawdown halved, equity 3.27×) |

The wallet picker covers MetaMask, Rabby, OKX, Coinbase, WalletConnect plus a catch-all `injectedWallet` connector that surfaces any other `window.ethereum` extension (Phantom-EVM, Brave, Trust, Bitget, Frame, Safe, etc.). Disconnect is an inline pill next to the address — no modal interstitial.

---

## Tests

Full suite — **83 tests, ~90s wall-clock** — across 5 layers:

```bash
pnpm run test               # contracts + listener + sdk + demo (no infra needed)
pnpm run test:integration   # 8 e2e tests on real postgres + anvil + chain (needs infra:up)
pnpm run test:all           # both
```

| Layer | Count | Runtime |
|---|---|---|
| Contracts (Foundry, fuzz 256 runs) | 15 | ~21 ms |
| Listener (FastAPI + ranking + canonical hash) | 37 | ~3 s |
| SDK (types + client + SSE parser) | 10 | ~2 s |
| RL demo (agent + market invariants) | 13 | ~1 s |
| Integration (real chain + DB + listener subprocess) | 8 | ~1m 25s |

CI runs all 5 on every PR — see [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

---

## Pitch (60-second version)

> Trading agents need supervision data — that's the actual RL bottleneck in
> finance. Right now there's no market for trader decisions. Tape is that
> market, and Arc's stablecoin-native fees are what make per-decision
> micropayments economical for the first time. Gas eats this on Ethereum;
> FX gymnastics kill it on non-USDC chains.

Demo: untrained RL agent → mediocre. Subscribe to Tape → live USDC stream
visible to judges. Same agent retrained with Tape data → measurable
performance lift (**Sharpe +1.82, win-rate +21pp, drawdown halved, equity 3.27×**).
Cut to trader dashboard → USDC earnings ticking up live.

Long-form pitch + design canvas + task checklist live in `plan/` (gitignored — working tree).

---

## License

MIT — see [`LICENSE`](LICENSE).
