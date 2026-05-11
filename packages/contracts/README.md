# @tape/contracts

Solidity contracts for Tape, deployed on Arc.

| Contract | Purpose |
|---|---|
| `TraderRegistry` | Opt-in, profile, default + tier pricing, verify/pause |
| `DecisionPointer` | One hash per captured decision; backend pinner is the only writer |
| `PaymentRouter` | 90/10 USDC split per query; only callable by AccessGate |
| `AccessGate` | One-shot buy: price lookup → router.split → emit DecisionAccessed |
| `MockUSDC` | Local-dev 6-decimals ERC-20; not deployed against real USDC chains |

## Quickstart

```bash
# from repo root
cd packages/contracts
forge install foundry-rs/forge-std OpenZeppelin/openzeppelin-contracts --no-commit
forge build
forge test -vv

# local deploy (anvil)
anvil &
DEPLOYER_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast

# Arc testnet
DEPLOYER_PRIVATE_KEY=0x... \
TREASURY_ADDRESS=0x... \
PINNER_ADDRESS=0x...   \
USDC_ADDRESS=0x...     \  # optional; if unset, MockUSDC is deployed
  forge script script/Deploy.s.sol --rpc-url $ARC_RPC_URL --broadcast --verify
```

After a deploy the script writes `deployments/<chainId>.json` with all addresses;
the backend and web app read that file at startup.

## Threat model (hackathon-grade)

- `PaymentRouter.split` is gated to `AccessGate` so payment + delivery are atomic.
- Only the protocol owner can flip `BuyerTier`. We skip on-chain attestations on purpose.
- `DecisionPointer.pin` is gated to a single backend signer. Loss of that key means
  no new pins until rotation; existing pins remain readable.
- No upgradeability. Re-deploy if a fix is needed.
