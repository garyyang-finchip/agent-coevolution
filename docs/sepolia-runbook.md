# Sepolia evidence runbook

`scripts/evidence-run.mjs` deploys `AgentCoevolutionRegistry` and replays, on a live network, the three acceptance cases and a blind first round that the test suite pins. It then reads the records back through a provider with no role, as the hand-over party would, and writes:

- `deployments/<network>.json`: registry address, actor addresses, every session / candidate / statement identifier created, the closure-check results and the lineage resolved by the reader;
- `deployments/<network>.transactions.json`: every transaction with hash, block and gas.

## Requirements

- Node 22 and the repository's `npm install` (ethers v6).
- A funded deployer key. The run is about 100 transactions and about 16.4 M gas in total (registry deployment 3.49 M); at 2 gwei that is about 0.033 ETH, so fund at least 0.1 Sepolia ETH to leave room for gas-price spikes. Actor accounts are derived from the deployer key and topped up by the deployer on demand.
- An RPC endpoint.

## Run

```
RPC_URL=https://ethereum-sepolia-rpc.publicnode.com \
DEPLOYER_KEY=0x... \
node scripts/evidence-run.mjs --network sepolia
```

The blind first round waits for real time to pass (commit window about 150 s, reveal window about 240 s), so the run takes a few minutes. Reusing an already deployed registry: set `REGISTRY=0x...`.

Local rehearsal (what was done before delivery):

```
npx hardhat node &
LOCAL=1 RPC_URL=http://127.0.0.1:8545 DEPLOYER_KEY=0x... FAUCET_KEY=<hardhat account 0 key> \
node scripts/evidence-run.mjs --network local
```

## Expected reader results

| Query | Expected |
|---|---|
| `reviewClosureCheck(S1 C2)` | SATISFIED, 0 open |
| `reviewClosureCheck(S1 C)` | UNSATISFIED, 1 open (closure was on C2) |
| `reviewClosureCheck(S2 C)` | UNSATISFIED, 1 open |
| `reviewClosureCheck(S5 D)` | UNDETERMINABLE (D's intake still open) |
| `objectionStatus(S5 D, G)` | NOT_APPLICABLE (objection belongs to session 4) |
| `selectionsFor(S3, production)` | CONDITIONAL (objective v1) then SELECTED (objective v2) |
| `parentsOf(D)` resolved one level up | (S4, B1, keccak256("S4 B1")) and (S4, A1, keccak256("S4 A1")) |
| `sessionOf(S6).round` | 1 after both reveals |

## Verification

`deployments/build/standard-json-input.json` is the exact compiler input (solc 0.8.28, optimizer 200, via-IR, cancun) and `deployments/build/AgentCoevolutionRegistry.json` the resulting artifact; use them for Sourcify or Etherscan standard-JSON verification of the deployed registry.

## After the run

1. Commit `deployments/sepolia.json` and `deployments/sepolia.transactions.json`.
2. Add the registry address and block range to the README's deployment table.
3. Post the evidence as a reply in the Magicians thread (or, for a revision, edit that revision's post).
