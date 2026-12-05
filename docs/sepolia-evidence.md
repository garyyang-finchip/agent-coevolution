# Sepolia evidence

On 2026-12-05 the reference registry (v0.1.3, four modules behind a router) was deployed to Sepolia and the three acceptance cases and a blind first round were replayed on it: 100 transactions in blocks 12274967 to 12275178, every one with status 1. A party that never took part then read the records back, and every reader result matches the local rehearsal and the test suite.

Records: [`deployments/sepolia.json`](../deployments/sepolia.json) (addresses, actors, every session, candidate and statement identifier, reader results, method) and [`deployments/sepolia.transactions.json`](../deployments/sepolia.transactions.json) (label, sender, nonce, hash, block, gas and status of each transaction).

## Contracts

| Contract | Address | Block | Gas used | Sourcify |
|---|---|---|---|---|
| AgentCoevolutionRegistry (router) | [`0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF`](https://sepolia.etherscan.io/address/0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF) | 12274978 | 2,818,817 | exact match |
| SessionModule | [`0xb824d94cbE05AFba1ba4571370f99653F5EBa3e4`](https://sepolia.etherscan.io/address/0xb824d94cbE05AFba1ba4571370f99653F5EBa3e4) | 12274974 | 7,496,106 | exact match |
| CandidateModule | [`0xB0A2aACd5B51C6881E7ECF6520e337afaf728674`](https://sepolia.etherscan.io/address/0xB0A2aACd5B51C6881E7ECF6520e337afaf728674) | 12274975 | 2,988,442 | exact match |
| StatementModule | [`0x7b5E7A2041b04cEf19f005FCb4a59D81beEf498b`](https://sepolia.etherscan.io/address/0x7b5E7A2041b04cEf19f005FCb4a59D81beEf498b) | 12274976 | 9,319,284 | exact match |
| ViewModule | [`0xd7AC2bcD6E2f0bA653604eab5Ee98C2ca289B910`](https://sepolia.etherscan.io/address/0xd7AC2bcD6E2f0bA653604eab5Ee98C2ca289B910) | 12274977 | 7,885,993 | exact match |

All five are verified on Sourcify with an exact match of both creation and runtime bytecode, from `deployments/build/standard-json-input.json` (solc 0.8.28, optimizer 200 runs, via-IR, cancun). The router reports `supportsInterface(0xeab0a16a) = true` and `supportsInterface(0x01ffc9a7) = true`.

Deployer `0xF54d2f9Ee892204e98b1b11A7843aF34a22323fc`. Actors: agentA `0x3E1f69c00802F4eB4E8ab6b81DaF3a3010328c9A`, agentB `0x633aCc281fd5BAd3b8ac557cB126CCa2305f2A74`, reviewer `0xB54603b7471cD1883576A4259b3F858E5550f764`, selector2 (also host of S5) `0xf41Fa46CFBF4F7443b7A21040FDe0ee96b9F49B9`, selector3 `0xCab612752CeE9AA3A7685CDfF6fbaad383a2be7E`, intake `0x0F1da54c05e51ec107197048160b93D072eF9Fde`, agentE `0x42184b17DBF44445c3D958981d23a244514030a5`.

## What ran

| Transactions | Content |
|---|---|
| 1-7 | fund the seven actor accounts |
| 8-12 | deploy the four modules, then the router |
| 13-35 | S1, case 1 group 1: two seeds, recombination C, material objection, author response, revision C2 declaring the objection as influence, outcome, review closing the objection on C2, three pilot selections |
| 36-54 | S2, case 1 group 2: same start, objection deferred and never closed, three pilot selections of C |
| 55-68 | S3, case 2: pilot selection, conditional production selection under objective v1, objective v2, outcome, production selection under v2 |
| 69-83 | S4: two lineages to A1 and B1, objection on B1, A1 selected, B1 set aside (NOT_SELECTED, kept addressable) |
| 84-89 | S5, case 3: new host, fact, imports of B1 and A1 from S4, recombination D |
| 90-100 | S6: blind first round (commit, reveal, advance) |

## Reader results

Read through a provider with no role in any session.

| Query | Expected | Sepolia |
|---|---|---|
| `reviewClosureCheck(S1 C2)` | SATISFIED, 0 open | SATISFIED, 0 open |
| `reviewClosureCheck(S1 C)` | UNSATISFIED, 1 open (the closure was on C2) | UNSATISFIED, 1 open |
| `reviewClosureCheck(S2 C)` | UNSATISFIED, 1 open | UNSATISFIED, 1 open |
| `reviewClosureCheck(S5 D)` | UNDETERMINABLE (D's intake still open) | UNDETERMINABLE, 0 open |
| `objectionStatus(S1 C2, objection 1)` | CLOSED | CLOSED |
| `objectionStatus(S2 C, objection 9)` | OPEN | OPEN |
| `objectionStatus(S5 D, objection 21)` | NOT_APPLICABLE (the objection belongs to S4) | NOT_APPLICABLE |
| `objectionStatus(S4 B1, objection 21)` | OPEN | OPEN |
| `parentsOf(D)` | imports 13 and 14 in S5 | (S5, 13), (S5, 14) with their content hashes |
| `parentsOf(import 13)` | (S4, B1 = 12), content hash `keccak256("S4 B1")` | (S4, 12), hash matches |
| `influencesOf(D)` | fact 25 and objection 21 | 25, 21 |
| `candidateOf(D).generation` | 3 | 3 |
| `selectionsFor(S3, pilot)` | one selection | 15 |
| `selectionsFor(S3, production)` | CONDITIONAL under objective v1, then SELECTED under v2 | 16 CONDITIONAL (v1, conditions hash set), 19 SELECTED (v2) |
| `sessionOf(S6).round` | 1 after both reveals | 1 |

## Blind first round

Session 6 was opened in block 12275103 with commit deadline 1796463360 and reveal deadline 1796465160 (Unix seconds, block timestamps). The two commitments were mined in blocks 12275115 and 12275117 (timestamps 1796462604 and 1796462628, before the commit deadline); the reveals in blocks 12275174 and 12275176 (1796463384 and 1796463408, after it); `advanceRound` in block 12275178, before the reveal deadline. Each commitment equals `keccak256(abi.encode(6, author, contentHash, salt))` for the revealed content and salt recorded in `deployments/sepolia.json`, and the revealed candidates 16 and 17 carry the committed content hashes.

## Gas

| | Local node | Sepolia | Ratio |
|---|---|---|---|
| Value transfer to a new account | 21,000 | 204,600 | 9.7 |
| Module and router deployments (5) | 4,398,868 | 30,508,642 | 6.5 to 7.0 each |
| Registry calls (88) | 12,921,887 | 48,361,011 | 3.7 |
| All 100 transactions | 17,467,755 | 80,301,853 | 4.6 |

Sepolia currently charges several times more than a local node for creating accounts, code and storage. Calls that create new records cost 2.3 to 4.3 times the local figure; calls that only update existing slots, such as `advanceRound`, cost about the same (40,423 against 38,823). The largest transaction is the StatementModule deployment at 9,319,284 gas, 56 percent of the 16,777,216 per-transaction cap; the largest registry call is the recombination D at 1,717,529. At an effective gas price of about 0.0105 gwei the run cost 0.00084 Sepolia ETH in fees.

## Method

The run used `scripts/evidence-core.mjs` from commit `73e79888f6dcaf3e7ed9bca24fc5607d40af9253` of this repository, with `deployments/build/` from the same commit (SHA-256 digests in `deployments/sepolia.json`). It ran in a browser page against the public endpoint `ethereum-sepolia-rpc.publicnode.com`. No private key was present in the page: every transaction was signed beforehand by running the same core against a local node with chain id 11155111, fixed fees and generous gas limits, and the page attached those signatures to the transactions it built, checking that each recovered the expected sender. Signatures over identical transactions are deterministic, so the page's transactions matched the plan exactly.

At transaction 80 the endpoint answered a gas estimate from a node one block behind, which did not yet see candidate 12 (mined in the previous block); the estimate reverted with `AC_UnknownCandidate` and the core stopped before sending anything for that step. Transactions 80 to 100 were then broadcast as signed raw transactions in the planned order, each after the previous receipt and one further block. Transaction 90 (the blind session's `openSession`) was re-signed with deadlines taken from the chain clock, because the planned deadlines had passed during the pause. Senders, nonces and order are those of the plan, and the identifiers and reader results match the local rehearsal.

Since this run, `scripts/evidence-core.mjs` retries a rejected gas estimate after the next block (resetting the signer's nonce counter) and waits two blocks before the reader checks, so a lagging node behind a load-balanced endpoint no longer stops a run.

## Check it yourself

Any Sepolia endpoint and the ABI in `deployments/build/client-abi.json` are enough: call the view functions above on the router, or fetch the receipts of the hashes in `deployments/sepolia.transactions.json`.
