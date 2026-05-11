# Tape — Claude Code memory

## Local-only plan / design

`plan/` is gitignored. It holds the product plan, task checklist, design canvas,
pitch deck, talk-track / video / tweet drafts, and the running gap list
(`NOTES.md`). Imports below resolve on this machine; on a fresh clone they won't
exist — the project is self-describing via the tracked root files
(`README.md`, `CONTRIBUTING.md`).

Product plan + design context + gap list (local only — gitignored):

- @plan/PLAN.md
- @plan/TASKS.md
- @plan/NOTES.md
- @plan/design/README.md
- @plan/design/project/*
- @plan/pitch/*

Tracked in repo (always available):

- @README.md
- @CONTRIBUTING.md

## Repo layout

```
apps/web              Next.js (App Router): landing, marketplace, dashboard, docs, receipt, rl-demo
  └── src/
       app/           routes — page.tsx files, error.tsx, loading.tsx
       components/    Wordmark, WalletButton, SubscribeModal, OptInCard, ConnectPrompt,
                      TraderDashboard, MarketplaceBrowse, MarketplaceProfile, …
       hooks/         useTraders (React Query wrappers), usePersistentState (localStorage)
       lib/api/       zod-validated client (client.ts, schemas.ts)
       lib/wagmi.ts   wallet config (12 EVM connectors), inline ABIs, contractsReady() guard
packages/contracts    Foundry: TraderRegistry, PaymentRouter, DecisionPointer, AccessGate, MockUSDC
packages/sdk          tape-sdk (Python): subscribe iterator + USDC programmable allowance + CLI
services/listener     FastAPI: HL listener + chain pinner + public API + chain event tail
  └── tape_listener/
       core/          pure domain — schema, canonical hash, ranking, constants. NO I/O.
       api/           FastAPI routes + middleware + RFC 7807 error handlers
       (root)         I/O adapters — db, chain, hl_listener, pinner, access, seed
       scripts/       verify_whitelist.py — HL leaderboard verifier
services/demo         RL agent demo (baseline vs tape-trained, deterministic seed 1313)
tests/integration     End-to-end on real Postgres + Anvil + listener subprocess + contracts
scripts/              cross-platform shims: setup-py, dev-listener, run-pytest, run-forge, rl-demo
.github/workflows     CI: contracts (forge) · listener+sdk+demo (pytest) · web (next build) · integration
docker-compose.yml    postgres + anvil + listener + web
Makefile              POSIX alias for `pnpm run …` (`make help` lists targets)
```

## Tests (always run before declaring something done)

| Suite | Count | Runtime | Command |
|---|---|---|---|
| Contracts (Foundry, fuzz 256 runs) | 15 | ~21 ms | `pnpm run test:contracts` |
| Listener (FastAPI + ranking + canonical hash) | 37 | ~3 s | `pnpm run test:listener` |
| SDK (types + client + SSE parser) | 10 | ~1.6 s | `pnpm run test:sdk` |
| RL demo (agent + market invariants) | 13 | ~0.8 s | `pnpm run test:demo` |
| Integration (real chain + DB + listener) | 8 | ~1m 24s | `pnpm run test:integration` |

Total: **83 tests**, all green as of last run. The integration suite needs
`pnpm run infra:up` first (postgres + anvil in docker).

`pnpm run` is canonical because Make isn't on Windows by default. The
[Makefile](Makefile) aliases the same targets for POSIX users.

## Conventions

### Design + tokens
- **Design tokens are canonical.** `apps/web/src/styles/globals.css` is a 1:1
  port of `plan/design/project/styles.css`. Don't restyle from scratch —
  extend the CSS variables.
- **Responsive breakpoints in `globals.css`** — `.container`, `.split-2`,
  `.split-3`, `.only-mobile` / `.only-desktop`, `.page-topbar`. Marketplace
  and dashboard collapse to mobile column under 768 px; full data tables
  above. Use those, don't add new breakpoint logic inline.
- **demo_mode is the default everywhere.** Live mode requires explicit env
  vars + deployed contracts. Don't add features that *only* work in live
  mode. Both branches must be tested.

### Listener architecture
- **The listener is layered.** Pure domain in `core/`, HTTP in `api/`, I/O at
  the root. Importing `core/*` must never trigger DB or web3 boot. Compat
  shims at `tape_listener/schema.py` and `tape_listener/ranking.py` re-export
  from `core/` so old import paths keep working.
- **Magic numbers belong in `core/constants.py`.** No inline literals for
  batch sizes, timeouts, gas limits, lookback windows.
- **Canonical hash is load-bearing.** `keccak256(canonical_json)` is what
  gets pinned to `DecisionPointer`. Reordering a field, changing a default,
  or shifting timezone handling in `core/schema.py` breaks every existing
  pin. If you must change it, write a migration plan first.
- **TZDateTime everywhere.** All `occurred_at` / `created_at` / `pinned_at`
  columns are `DateTime(timezone=True)` because Postgres rejects naive
  timestamps where SQLite allows them.
- **Background workers must be cancellable.** Pinner, chain event tail, HL
  listener all run as `asyncio.create_task` inside the FastAPI lifespan and
  are cancelled on teardown. Avoid blocking RPC calls from request handlers.
- **Pinner is idempotent.** `chain.pin_decision_idempotent` pre-checks
  `DecisionPointer.isPinned` so a listener restart doesn't re-submit txs that
  would revert with `AlreadyPinned`. New chain operations should be too.
- **Errors as RFC 7807.** All FastAPI errors return `application/problem+json`
  with `type / title / status / detail`. Stack traces never leak — they go
  to `request_id`-tagged logs server-side.
- **Health is split.** `/healthz/live` is unconditional 200 (cheap probe);
  `/healthz/ready` does DB round-trip + chain RPC ping and returns 503 if
  either fails. The legacy `/health` is preserved for SDK back-compat.

### Web app
- **Type-safe API client.** `apps/web/src/lib/api/client.ts` validates every
  response with zod. If you change a listener payload shape, update the
  schema in `apps/web/src/lib/api/schemas.ts` in the same change — a skew
  surfaces as a clear `ApiError`, not an `undefined` deep in render code.
- **Trader dashboard is wallet-required.** `/dashboard` has three states
  and no public-data fallback:
  - disconnected → `<ConnectPrompt />`
  - connected + 200 from `/traders/{addr}` → full dashboard keyed off the
    connected wallet
  - connected + 404 → `<OptInCard />` calling `TraderRegistry.optIn(...)`
  Never show third-party trader data on `/dashboard`. Public profile views
  live at `/marketplace/<address>`. No `?address=` URL override.
- **WalletButton is the single connect/disconnect surface** —
  `apps/web/src/components/WalletButton.tsx` wraps `ConnectButton.Custom`.
  Use it everywhere; don't drop a raw `<ConnectButton>` inline.
- **Wallet config has explicit connectors.** `apps/web/src/lib/wagmi.ts`
  registers MetaMask · Rabby · OKX · Coinbase · WalletConnect plus an
  `injectedWallet` catch-all so any other `window.ethereum` extension
  (Phantom-EVM, Brave, Trust, Frame, Safe, …) is reachable. If you add a
  feature that needs a particular wallet, prefer extending this list over
  documenting "you need extension X."
- **`contractsReady()` guards on-chain UI.** Components that call
  `useWriteContract` must render a "contracts not configured" notice if
  `contractsReady()` is false — the app stays usable in pure demo mode
  even with `NEXT_PUBLIC_*_ADDRESS` env vars unset.
- **localStorage state via `usePersistentState`.** Privacy toggles, hint
  dismissals, etc. — namespace with `tape:` prefix; per-trader state is
  keyed by address (`tape:privacy:0x…`). The hook is SSR-safe; never
  read/write `localStorage` directly in render code.

## How to add an endpoint (the workflow that won't break tests)

1. Route in `services/listener/tape_listener/api/<surface>.py`.
2. Mirror response shape in `apps/web/src/lib/api/schemas.ts`; add a method
   to `apps/web/src/lib/api/client.ts`.
3. Test in `services/listener/tests/test_api.py` (unit-level, in-process
   FastAPI client). If it touches chain, also extend
   `tests/integration/test_e2e.py`.
4. Run `pnpm run test:listener test:integration`.

## How to add a wallet flow

1. Read the contract from inline ABIs in `apps/web/src/lib/wagmi.ts` (extend
   them if needed; keep ABIs minimal — only the methods the web actually calls).
2. Use `useReadContract` / `useWriteContract` from wagmi inside the component.
3. Render a graceful fallback when `contractsReady()` is false — the page
   must still load in demo mode.
4. Wrap state transitions in a clear step-by-step UI (see `SubscribeModal`'s
   pickingDecision → approving → requesting → waitingServe → served pattern).
5. Catch errors per-step and surface them as `application/problem+json`-styled
   `Notice` blocks; never let a thrown promise escape into the React tree.

## Don't

- **Don't show trader data on `/dashboard` without a connected wallet** —
  it conflates "your account" with "browsing." Public profile views live
  at `/marketplace/<address>`.
- **Don't add a `?address=` URL override to `/dashboard`** — it confused
  users in v1 of the build because the dashboard is the trader's *own*
  view. If you need to view another trader, route to the marketplace profile.
- **Don't drop a raw `<ConnectButton>` inline** — use `WalletButton` so
  the connect/connected/disconnect/wrong-chain UI stays consistent across
  marketplace, profile, dashboard, and any future surface.
- Don't reuse pptxgenjs option objects across calls (mutates in place).
- Don't write to `data/` from tests — use the per-session SQLite in
  `tests/conftest.py`.
- Don't log secrets. `repr(exc)` in `pinner._run` is only safe because chain
  errors don't carry credentials. If you log around chain.py, double-check.
- Don't add wagmi `useWriteContract` hooks without a `contractsReady()` guard
  (UI must still render when `NEXT_PUBLIC_*_ADDRESS` is unset).
- Don't bump `schema_version` in `core/schema.py` casually — it changes every
  pinned hash on chain.
