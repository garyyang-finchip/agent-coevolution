# Sepolia evidence runbook

The evidence run deploys the reference registry (four modules, then the router) and replays, on a live network, the four acceptance cases, a blind first round and an objection's round trip through another session, all of which the test suite pins. It then reads the records back through a provider with no role, as a hand-over party would.

The logic lives in `scripts/evidence-core.mjs`, which depends only on the ethers object it is given. It runs in Node through `scripts/evidence-run.mjs`, or in a browser page through `scripts/evidence-browser.js`.

## Gas on Sepolia

Sepolia currently prices code deposit and new storage several times higher than mainnet and caps a transaction at 16,777,216 gas. The single-contract registry of v0.1.2 estimated at 25.0 M gas to deploy, which is why v0.1.3 splits it into modules. The runner takes every gas limit from a live `eth_estimateGas` plus 20 percent (capped below 2^24) and sets the priority fee to the node's suggestion with a floor of 0.01 gwei. Fund the deployer with 0.1 Sepolia ETH; actor accounts are derived from the deployer key and topped up on demand. The blind first round waits for real time (600 s commit window, 600 s reveal window), and every session sets a 60 s minimum intake, so each `closeIntake` waits until 60 s after the candidate's submission. The run of 2026-12-05 used 80.3 M gas in total, 0.00084 ETH in fees at about 0.0105 gwei; the largest single transaction was the StatementModule deployment at 9.3 M gas (`docs/sepolia-evidence.md`).

Public endpoints balance requests over several nodes, and a node one block behind can reject a gas estimate whose preconditions were mined a block earlier. The runner retries such an estimate after the next block (nothing is sent by a rejected estimate) and waits two blocks before the reader checks.

## Node

```
npm install
npx hardhat build && node tools/build-artifacts.mjs     # or use deployments/build/ as committed
RPC_URL=https://ethereum-sepolia-rpc.publicnode.com DEPLOYER_KEY=0x... \
node scripts/evidence-run.mjs --network sepolia
```

Records: `deployments/sepolia.json` (contract addresses, actors, every session / candidate / statement identifier, reader results) and `deployments/sepolia.transactions.json` (hash, block, gas per transaction).

Local rehearsal:

```
npx hardhat node &
LOCAL=1 RPC_URL=http://127.0.0.1:8545 DEPLOYER_KEY=0x... FAUCET_KEY=<hardhat account 0 key> \
node scripts/evidence-run.mjs --network local
```

## Browser

`scripts/evidence-browser.js` is pasted into the developer console of a page whose origin may call the RPC endpoint (for example the endpoint's own page). It loads ethers from a CDN, fetches `scripts/evidence-core.mjs` and `deployments/build/*.json` from a pinned commit of this repository, checks their SHA-256 against the values written in it, and runs. Progress and results are kept in `window.coevolution`.

## Expected reader results

| Query | Expected |
|---|---|
| `reviewClosureCheck(S1 C2)` | SATISFIED, 0 open |
| `reviewClosureCheck(S1 C)` | UNSATISFIED, 1 open (closure was on C2) |
| `reviewClosureCheck(S2 C)` | UNSATISFIED, 1 open |
| `reviewClosureCheck(S5 D)` | UNDETERMINABLE (D's intake still open) |
| `objectionStatus(S5 D, G)` | NOT_APPLICABLE (objection belongs to session S4) |
| `selectionsFor(S3, production)` | CONDITIONAL (objective v1), then SELECTED (objective v2) |
| `parentsOf(D)`, one level up | (S4, B1) and (S4, A1) with their content hashes |
| `parentsOf(S6 D)`, `parentsOf(S6 C)` | (S6, C); (S6, A0) and (S6, B0) |
| `influencesOf(S6 D)` | the FAILURE outcome on C and the host's SUGGESTION on C |
| `selectionsFor(S6, pilot)` | C SELECTED, its withdrawal, D SELECTED |
| D's note hash | equals the hash of `material/noteD.json`, whose part from `new` names the host and the two statements |
| `sessionOf(S7).round` | 1 after both reveals |
| `intakeClosedAt(S1 C2)` | a time at least `minIntake` (60 s) after C2's submission, and an INTAKE statement with code CLOSE filed by the host |
| `objectionStatus(S8 Y, F)` before the review | OPEN: Y returned to S8 through S9 and descends from X |
| `reviewClosureCheck(S8 Y)` | UNSATISFIED (1) before the review of F on Y, SATISFIED after it; X stays UNSATISFIED (1) |
| `objectionStatus(S8 Y, F2)` | NOT_APPLICABLE: F2 was raised in S9 |
| `supportsInterface(0x60892142)` | true |

For case 4, `tools/case4-path.mjs` reads the path back from the chain as a party with no role and checks every hash against `examples/case-4-failure-to-new-element/material/`, which the Node runner writes from the run.

## Verification

`deployments/build/standard-json-input.json` is the exact compiler input (solc 0.8.28, optimizer 200, via-IR, cancun) for all five deployable contracts; `deployments/build/<Contract>.json` holds each artifact. Use them for Sourcify or Etherscan standard-JSON verification.

## Keyless browser runs

The key never needs to enter a browser page. The runs of 2026-12-05 (0.1.3) and 2026-12-08 (0.3.0) both signed every transaction beforehand by running the same core against a local node started with chain id 11155111, fixed fees (max fee 0.05 gwei, priority fee 0.01 gwei) and gas limits well above the live estimates. Transaction signatures are deterministic, so a page that rebuilds an identical transaction can attach the kept signature.

The 0.3.0 run went one step further: before planning, the local node was given the deployer's and the actors' live Sepolia nonces and balances, so that contract addresses and every identifier equal the live ones, and the page broadcast the signed raw transactions in order instead of rebuilding them. Before each transaction the page simulates it with `eth_call` and waits while it would revert: a minimum intake period not yet over, a commit deadline not yet passed, or a node behind a load-balanced endpoint that does not yet see the previous transaction. The one transaction whose content depends on the live clock, the blind session's `openSession` with its deadlines, is re-signed when the broadcast reaches it. `docs/sepolia-evidence.md` describes both runs.

## After the run

1. Commit `deployments/sepolia.json`, `deployments/sepolia.transactions.json` and `docs/sepolia-evidence.md`.
2. Add the addresses to the README.
3. Add the evidence to the revision's existing post in the Magicians thread.
