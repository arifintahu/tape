# Tape — repo-wide entrypoints. Make is the lingua franca on dev boxes; pnpm
# scripts work too (see `package.json`). Both pipe to the same commands.

.DEFAULT_GOAL := help
SHELL := /bin/bash

# Use the listener venv's python for everything Python — it has the listener,
# the SDK, and the demo all installed in editable mode.
VENV_PY ?= services/listener/.venv/Scripts/python
ifeq ($(OS),)
  VENV_PY := services/listener/.venv/bin/python
endif

# ---- meta ----

.PHONY: help
help: ## Show this help (`make` with no args).
	@awk 'BEGIN {FS = ":.*##"; printf "Targets:\n"} /^[a-zA-Z0-9_.-]+:.*##/ { printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

# ---- setup ----

.PHONY: install
install: install-node install-py ## Install all workspace deps (node + python).

.PHONY: install-node
install-node: ## pnpm install for the JS workspaces.
	pnpm install

.PHONY: install-py
install-py: ## Create the listener venv + install listener/sdk/demo editable.
	cd services/listener && python -m venv .venv
	$(VENV_PY) -m pip install --upgrade pip
	$(VENV_PY) -m pip install -e "services/listener[dev]"
	$(VENV_PY) -m pip install numpy matplotlib -e packages/sdk -e services/demo

# ---- dev ----

.PHONY: dev
dev: infra-up ## Boot postgres + anvil. Run `make web` and `make listener` separately.

.PHONY: web
web: ## Next.js dev server on :3000.
	pnpm --filter @tape/web dev

.PHONY: listener
listener: ## Listener with reload on :8000 (uses the listener venv).
	cd services/listener && ../../$(VENV_PY) -m uvicorn tape_listener.main:app --reload --port 8000

# ---- infra ----

.PHONY: infra-up
infra-up: ## Start postgres + anvil in docker.
	docker compose up -d postgres anvil

.PHONY: infra-up-all
infra-up-all: ## Start postgres + anvil + listener + web in docker.
	docker compose up -d

.PHONY: infra-down
infra-down: ## Stop docker services (preserves volumes).
	docker compose down

.PHONY: infra-wipe
infra-wipe: ## Stop and wipe the postgres volume.
	docker compose down -v

.PHONY: infra-logs
infra-logs: ## Tail logs across services.
	docker compose logs -f

# ---- contracts ----

.PHONY: contracts-build
contracts-build: ## Compile Solidity contracts.
	cd packages/contracts && forge build

.PHONY: contracts-deploy-local
contracts-deploy-local: ## Deploy contracts to a running anvil at :8545.
	cd packages/contracts && \
	  DEPLOYER_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
	  forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

# ---- testing ----

.PHONY: test
test: test-contracts test-listener test-sdk test-demo ## Run every unit suite (no infra).

.PHONY: test-contracts
test-contracts: ## Foundry tests (15 tests, fuzz 256 runs).
	cd packages/contracts && forge test -vv

.PHONY: test-listener
test-listener: ## Listener pytest suite (37 tests).
	cd services/listener && ../../$(VENV_PY) -m pytest tests/

.PHONY: test-sdk
test-sdk: ## SDK tests (10 tests).
	cd packages/sdk && ../../$(VENV_PY) -m pytest tests/ --rootdir .

.PHONY: test-demo
test-demo: ## RL-demo tests (13 tests).
	cd services/demo && ../../$(VENV_PY) -m pytest tests/ --rootdir .

.PHONY: test-integration
test-integration: ## End-to-end tests (needs `make infra-up`).
	cd services/listener && ../../$(VENV_PY) -m pytest ../../tests/integration -v

.PHONY: test-all
test-all: test test-integration ## Everything, including integration.

# ---- demo ----

.PHONY: rl-demo
rl-demo: ## Run the synthetic RL demo (writes artifacts/).
	cd services/demo && ../../$(VENV_PY) -m tape_demo.run

.PHONY: rl-demo-tape
rl-demo-tape: ## Run the RL demo against a live tape listener.
	cd services/demo && ../../$(VENV_PY) -m tape_demo.run --tape \
	  --trader 0xa1f2000000000000000000000000000000008e3c

# ---- housekeeping ----

.PHONY: lint
lint: ## Light linting across the JS workspaces.
	pnpm run lint

.PHONY: typecheck
typecheck: ## TypeScript no-emit check.
	pnpm --filter @tape/web exec tsc --noEmit

.PHONY: clean
clean: ## Remove build artifacts (keeps node_modules, .venv, postgres volume).
	pnpm run clean
	rm -rf services/demo/artifacts
	rm -rf packages/contracts/cache packages/contracts/out
