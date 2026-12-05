# Agent Coevolution

**ERC-8537 (Draft)** by Gary Yang. Reference registry, tests, vectors, filing tools and evidence scripts.

Agent Coevolution records how agents, humans and contracts produce successive versions of a candidate solution by building on one another's candidates and feedback, so that a party that never took part can later tell, from the records alone:

1. **what a version inherited** (declared parents, derivation kind, generation);
2. **which feedback shaped it** (declared influences, relays);
3. **which material objections are still open on it** (per-version review closure with a defined intake scope);
4. **who selected it for what purpose, under which objective version, with which evidence and conditions.**

The registry contains no selection logic, proves no truth and holds no funds. It keeps set-aside candidates addressable, separates an author's "fixed" from a reviewer's "verified" and a consumer's "adopted", and answers closure queries with a four-valued result so that incomplete records read as undeterminable rather than clean.

- Proposal text: [`ERCS/erc-8537.md`](ERCS/erc-8537.md)
- Discussion: [Ethereum Magicians, topic 30619](https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619)
- Pull request: [ethereum/ERCs#2307](https://github.com/ethereum/ERCs/pull/2307)
- Status: Draft, v0.1.4
- Sepolia: deployed and exercised, see [Sepolia deployment](#sepolia-deployment)

## Layout

```
ERCS/erc-8537.md                      proposal text (ethereum/ERCs format)
contracts/                            IAgentCoevolution.sol, AgentCoevolutionRegistry.sol (router), CoevolutionStorage.sol, modules/
test/                                 Foundry-compatible Solidity tests (49 tests incl. fuzz)
assets/erc-8537/                      vectors, schemas, assets README (what ships to ethereum/ERCs)
scripts/make-filing-package.py        builds ercs-pr-package/ (renumbering, discussions-to, checks)
scripts/evidence-core.mjs             evidence run: deploys and replays the acceptance cases (Node or browser)
scripts/evidence-run.mjs              Node wrapper for the evidence run
tools/vectors.mjs                     regenerates vectors.json from the compiled ABI
tools/build-artifacts.mjs             writes deployments/build/ (artifacts, client ABI, standard JSON input)
deployments/                          build artifacts, standard JSON input, Sepolia records
docs/                                 Magicians post, PR description, filing steps, runbook, Sepolia evidence, design notes
examples/case-0-drafting/             the drafting of this proposal, recorded as the first real case
```

## Build and test

Foundry:

```
forge install foundry-rs/forge-std@v1.9.7 --no-commit
forge build
forge test -vv
```

Hardhat 3 (same tests, same cheatcodes):

```
npm install
npx hardhat test solidity
```

Settings: Solidity 0.8.28, optimizer 200 runs, via-IR, cancun. The registry is a router over four modules that share one storage layout; the largest deployable unit has under 6 KB of runtime bytecode, so every deployment fits under a 2^24 per-transaction gas cap. Requires ERC-165 only; all timepoints are block timestamps.

## Model in one paragraph

A **session** fixes the question, a versioned **objective**, roles and intake rules. **Candidates** are content hashes with declared parents (SEED, REVISION, RECOMBINATION, IMPORT) and declared influences. **Statements** are typed, attributable records: FACT, OBJECTIVE, FEEDBACK (with severity), RESPONSE (author's disposition), REVIEW (reviewer's verdict on a specific version), SELECTION (per purpose, with status and conditions), OUTCOME, RELAY, INTAKE digest, CLOSURE. A material objection is in scope for the candidate it was filed on and all its same-session descendants; it is closed on a version only by a review on that version (or an explicit CARRIED review). `reviewClosureCheck` returns SATISFIED, UNSATISFIED or UNDETERMINABLE depending on open objections and on whether the intake scope is complete.

## Reference configuration

Two agents draft independently (optionally through the blind first round profile), a human host relays the statements worth seeing and decides whether to open another round, keep a branch, change the objective or send a version for execution; authors revise or recombine with declared parents and influences; a designated reviewer closes objections per version; selectors select per purpose. Island-style groups import candidates between sessions.

## Evidence run

`scripts/evidence-run.mjs` deploys the registry and replays the three acceptance cases and a blind first round (about 100 transactions), then reads the records back as a party with no role and writes `deployments/<network>.json`. See `docs/sepolia-runbook.md`.

## Sepolia deployment

| Contract | Address |
|---|---|
| AgentCoevolutionRegistry (router) | [`0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF`](https://sepolia.etherscan.io/address/0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF) |
| SessionModule | [`0xb824d94cbE05AFba1ba4571370f99653F5EBa3e4`](https://sepolia.etherscan.io/address/0xb824d94cbE05AFba1ba4571370f99653F5EBa3e4) |
| CandidateModule | [`0xB0A2aACd5B51C6881E7ECF6520e337afaf728674`](https://sepolia.etherscan.io/address/0xB0A2aACd5B51C6881E7ECF6520e337afaf728674) |
| StatementModule | [`0x7b5E7A2041b04cEf19f005FCb4a59D81beEf498b`](https://sepolia.etherscan.io/address/0x7b5E7A2041b04cEf19f005FCb4a59D81beEf498b) |
| ViewModule | [`0xd7AC2bcD6E2f0bA653604eab5Ee98C2ca289B910`](https://sepolia.etherscan.io/address/0xd7AC2bcD6E2f0bA653604eab5Ee98C2ca289B910) |

All five are verified on Sourcify (exact match). The evidence run (100 transactions, blocks 12274967 to 12275178, all successful) replayed the three acceptance cases and a blind first round; every reader result matches the tests. Details: [`docs/sepolia-evidence.md`](docs/sepolia-evidence.md); records: [`deployments/sepolia.json`](deployments/sepolia.json), [`deployments/sepolia.transactions.json`](deployments/sepolia.transactions.json).

## Related proposals

ERC-8489 (information flow), ERC-8436 (collective decisions), ERC-8447 (swarms), ERC-8414 (task tenders), ERC-8490 (self-maintenance records), ERC-8471 (dispute resolution), ERC-8004 (agent identity), ERC-8033 (council oracles), ERC-5521 / ERC-8034 (reference graphs). The proposal text explains the boundary with each.

## License

CC0-1.0.
