# Sepolia evidence

On 2026-12-08 the reference registry of revision 0.3.0 (four modules behind a router, interface id `0x60892142`) was deployed to Sepolia and the four acceptance cases, a blind first round and an objection's round trip through another session were replayed on it: 123 transactions in blocks 12296211 to 12296376, every one with status 1. A party that never took part then read the records back, and every reader result equals the one the test suite pins and the local rehearsal produced.

Records: [`deployments/sepolia.json`](../deployments/sepolia.json) (addresses, actors, every session, candidate and statement identifier, reader results, case 4 material and hashes, method) and [`deployments/sepolia.transactions.json`](../deployments/sepolia.transactions.json) (label, sender, nonce, hash, block, gas and status of each transaction). The earlier run of revision 0.1.3 is kept in `deployments/sepolia-v0.1.3.json` and `deployments/sepolia-v0.1.3.transactions.json`; see the last section.

## Contracts

| Contract | Address | Block | Gas used | Sourcify |
|---|---|---|---|---|
| AgentCoevolutionRegistry (router) | [`0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1`](https://sepolia.etherscan.io/address/0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1) | 12296215 | 2,855,923 | exact match |
| SessionModule | [`0x462414D6eA44c65D4F8b03f703333bb01cF08443`](https://sepolia.etherscan.io/address/0x462414D6eA44c65D4F8b03f703333bb01cF08443) | 12296211 | 7,704,862 | exact match |
| CandidateModule | [`0x417384CAE052F0568C433Ee1cdf53270923fb34f`](https://sepolia.etherscan.io/address/0x417384CAE052F0568C433Ee1cdf53270923fb34f) | 12296212 | 3,149,235 | exact match |
| StatementModule | [`0x119843211FEEff3E75b5e4a0705f2a51975A13f5`](https://sepolia.etherscan.io/address/0x119843211FEEff3E75b5e4a0705f2a51975A13f5) | 12296213 | 9,851,234 | exact match |
| ViewModule | [`0x2626191c69a293965177F3e9a3aFe0249FDe6afc`](https://sepolia.etherscan.io/address/0x2626191c69a293965177F3e9a3aFe0249FDe6afc) | 12296214 | 8,306,636 | exact match |

All five are verified on Sourcify with an exact match of both creation and runtime bytecode, from `deployments/build/standard-json-input.json` at commit `23710cad01665bfc4112cd657af5c3207785bd51` (solc 0.8.28, optimizer 200 runs, via-IR, cancun). The router reports `supportsInterface(0x60892142) = true` and `supportsInterface(0x01ffc9a7) = true`.

Deployer `0xF54d2f9Ee892204e98b1b11A7843aF34a22323fc`. Actors: agentA `0x3E1f69c00802F4eB4E8ab6b81DaF3a3010328c9A`, agentB `0x633aCc281fd5BAd3b8ac557cB126CCa2305f2A74`, reviewer `0xB54603b7471cD1883576A4259b3F858E5550f764`, selector2 (also host of S5) `0xf41Fa46CFBF4F7443b7A21040FDe0ee96b9F49B9`, selector3 `0xCab612752CeE9AA3A7685CDfF6fbaad383a2be7E`, intake `0x0F1da54c05e51ec107197048160b93D072eF9Fde`, agentE (also the operator of case 4) `0x42184b17DBF44445c3D958981d23a244514030a5`.

## What ran

Every session sets a 60 s minimum intake, and every `closeIntake` waited for it.

| Transactions | Content |
|---|---|
| 1-5 | deploy the four modules, then the router |
| 6-28 | S1, case 1 group 1: two seeds, recombination C, material objection, author response, revision C2 declaring the objection as influence, outcome, review closing the objection on C2, three pilot selections |
| 29-47 | S2, case 1 group 2: same start, objection deferred and never closed, three pilot selections of C |
| 48-61 | S3, case 2: pilot selection, conditional production selection under objective v1, objective v2, outcome, production selection under v2 |
| 62-76 | S4: two lineages to A1 and B1, objection on B1, A1 selected, B1 set aside (NOT_SELECTED, kept addressable) |
| 77-82 | S5, case 3: new host, fact, imports of B1 and A1 from S4, recombination D |
| 83-100 | S6, case 4: seeds A0 and B0, recombination C, C selected for a pilot, OUTCOME FAILURE, selection withdrawn, the host relays the failure and proposes a new element, D revises C with the new element, OUTCOME SUCCESS, D selected |
| 101-111 | S7: blind first round (commit, reveal, advance) |
| 112-123 | S8 and S9: X with a material objection F in S8, imported into S9 and back into S8 as Y with X's content hash; an objection F2 raised in S9; review of F on Y |

## Reader results

Read through a provider with no role in any session.

| Query | Expected | Sepolia |
|---|---|---|
| `reviewClosureCheck(S1 C2)` | SATISFIED, 0 open | SATISFIED, 0 open |
| `reviewClosureCheck(S1 C)` | UNSATISFIED, 1 open (the closure was on C2) | UNSATISFIED, 1 open |
| `reviewClosureCheck(S2 C)` | UNSATISFIED, 1 open | UNSATISFIED, 1 open |
| `reviewClosureCheck(S5 D)` | UNDETERMINABLE (D's intake still open) | UNDETERMINABLE, 0 open |
| `objectionStatus(S1 C2, F)` / `(S2 C, F)` | CLOSED / OPEN | CLOSED / OPEN |
| `objectionStatus(S5 D, objection on B1)` / `(S4 B1, same)` | NOT_APPLICABLE (raised in S4) / OPEN | NOT_APPLICABLE / OPEN |
| `parentsOf(S5 D)`, origin of the B1 import | imports 13 and 14; (S4, B1 = 12) with `keccak256("S4 B1")` | as expected, hash matches |
| `candidateOf(S5 D).generation`, `influencesOf(S5 D)` | 3; fact 33 and objection 29 | 3; 33, 29 |
| `selectionsFor(S3, production)` | CONDITIONAL under objective v1, then SELECTED under v2 | 24 CONDITIONAL (v1, conditions hash set), 27 SELECTED (v2) |
| `parentsOf(S6 D)`, `parentsOf(S6 C)` | C; A0 and B0 | 18; 16 and 17 |
| `candidateOf(S6 C / D)` | RECOMBINATION generation 1 / REVISION generation 2 | as expected |
| `influencesOf(S6 D)` | the FAILURE on C (against C's pilot selection) and the host's SUGGESTION on C | 35 OUTCOME FAILURE on 18, target 34; 38 FEEDBACK SUGGESTION on 18, filer the host |
| RELAY in S6 | recipient agentA, target the FAILURE | agentA, 35 |
| FAILURE and SUCCESS | same objective version | both version 1 |
| `selectionsFor(S6, pilot)` | C SELECTED, its withdrawal, D SELECTED | 34 SELECTED, 36 WITHDRAWN, 41 SELECTED |
| D's note and content hashes | equal the hashes of `material/noteD.json` and `material/d.json` | both match |
| `intakeClosedAt(S1 C2)` | at least 60 s after submission, an INTAKE CLOSE statement by the host, the one named in `IntakeClosed` | open 72 s, statement 8, code CLOSE, filer the host, matches the event |
| `isDescendant(S8 X, S8 Y)` | true, determinable | true, true |
| `objectionStatus(S8 Y, F)` before / after the review | OPEN / CLOSED | OPEN / CLOSED |
| `reviewClosureCheck(S8 Y)` before / after the review | UNSATISFIED (1) / SATISFIED | UNSATISFIED (1) / SATISFIED (0) |
| `reviewClosureCheck(S8 X)` | UNSATISFIED (1): only a review on Y closed F for Y | UNSATISFIED (1) |
| `objectionStatus(S8 Y, F2)`, `objectionStatus(S9 import, F)` | NOT_APPLICABLE: each objection counts only in its own session | NOT_APPLICABLE, NOT_APPLICABLE |
| `sessionOf(S7).round` | 1 after both reveals | 1 |

The round trip is the scenario reported on Ethereum Magicians against revision 0.2.0: before the fix, Y would have read NOT_APPLICABLE for F and SATISFIED once its intake closed. With the material in `examples/case-4-failure-to-new-element/material/`, `tools/case4-path.mjs` recovers the case 4 path from these records and checks every hash.

## Blind first round

Session 7 was opened in block 12296321 with commit deadline 1796744868 and reveal deadline 1796745468 (Unix seconds, block timestamps). The commitments were mined in blocks 12296327 and 12296328 (timestamps 1796744568 and 1796744580, before the commit deadline); the reveals in blocks 12296352 and 12296353 (1796744880 and 1796744892, after it); `advanceRound` in block 12296354, before the reveal deadline. Each commitment equals `keccak256(abi.encode(7, author, contentHash, salt))` for the revealed content and salt recorded in `deployments/sepolia.json`.

## Gas and fees

| | Local node | Sepolia | Ratio |
|---|---|---|---|
| Module and router deployments (5) | 4,588,890 | 31,867,890 | 6.6 to 7.0 each |
| Registry calls (118) | 19,454,560 | 73,814,748 | 3.8 (1.0 to 4.3) |
| All 123 transactions | 24,043,450 | 105,682,638 | 4.4 |

As in the earlier run, Sepolia charges several times the local figure for creating code and storage, while calls that only update existing slots cost about the same. The largest transaction is the StatementModule deployment at 9,851,234 gas, 59 percent of the 16,777,216 per-transaction cap; the largest registry call is the recombination D of case 3 at 1,717,797. `closeIntake` now files a statement and costs 727,129 gas on Sepolia. The run cost 0.00108 Sepolia ETH in fees at an average of 0.0102 gwei.

## Method

Every transaction was produced by `scripts/evidence-core.mjs` at commit `23710cad01665bfc4112cd657af5c3207785bd51` (SHA-256 digests of the core, the build artifacts and the case 4 template in `deployments/sepolia.json`), run against a local node with chain id 11155111 whose accounts held the deployer's and actors' live Sepolia nonces and balances, so that contract addresses and identifiers equal the live ones. The core signed each transaction with fixed fees (max fee 0.05 gwei, priority fee 0.01 gwei) and gas limits well above its estimates. A browser page then broadcast the signed transactions to the public endpoint `ethereum-sepolia-rpc.publicnode.com` in the planned order, each after the previous receipt. Before each one it simulated the transaction and waited while it would revert: a minimum intake period not yet over (each `closeIntake`), the commit deadline not yet passed (the reveals), or a node behind the endpoint that did not yet see the previous transaction. No private key was present in the page.

Transaction 101, the blind session's `openSession`, was re-signed when the broadcast approached it, with deadlines taken from the chain clock; every other transaction is byte-identical to the plan. The reader results before the review in session 8 were read when the broadcast reached that review. Every reader result equals the planned one, except the submission and close times of S1 C2's intake, which come from the chain clock.

## Earlier run: revision 0.1.3 (2026-12-05)

The first run deployed the 0.1.3 code (interface id `0xeab0a16a`, router `0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF`, all five contracts exact matches on Sourcify) and replayed cases 1 to 3 and a blind first round in 100 transactions, blocks 12274967 to 12275178, all successful, with every reader result as the tests pinned. It ran the core in a browser page with signatures planned the same way; at transaction 80 a node one block behind the endpoint rejected a gas estimate, and transactions 80 to 100 were broadcast as signed raw transactions, transaction 90 re-signed with chain-clock deadlines. Its records are `deployments/sepolia-v0.1.3.json` and `deployments/sepolia-v0.1.3.transactions.json`. That deployment predates the distinct-parent check of 0.2.0 and the cross-session scope and inspectable intake of 0.3.0.

## Check it yourself

Any Sepolia endpoint and the ABI in `deployments/build/client-abi.json` are enough: call the view functions above on the router, fetch the receipts of the hashes in `deployments/sepolia.transactions.json`, or run `tools/case4-path.mjs` with `RPC_URL` set.
