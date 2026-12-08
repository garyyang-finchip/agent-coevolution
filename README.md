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
- Status: Draft, v0.3.1
- Sepolia: see [Sepolia deployment](#sepolia-deployment)

## Layout

```
ERCS/erc-8537.md                      proposal text (ethereum/ERCs format)
contracts/                            IAgentCoevolution.sol, AgentCoevolutionRegistry.sol (router), CoevolutionStorage.sol, modules/
test/                                 Foundry-compatible Solidity tests (56 tests incl. fuzz)
assets/erc-8537/                      vectors, schemas, assets README (what ships to ethereum/ERCs)
scripts/make-filing-package.py        builds ercs-pr-package/ (renumbering, discussions-to, checks)
scripts/evidence-core.mjs             evidence run: deploys and replays the acceptance cases (Node or browser)
scripts/evidence-run.mjs              Node wrapper for the evidence run
tools/vectors.mjs                     regenerates vectors.json from the compiled ABI
tools/build-artifacts.mjs             writes deployments/build/ (artifacts, client ABI, standard JSON input)
deployments/                          build artifacts, standard JSON input, Sepolia records
docs/                                 Magicians post, PR description, filing steps, runbook, Sepolia evidence, design notes
examples/case-0-drafting/             the drafting of this proposal, recorded as the first real case
examples/case-4-failure-to-new-element/  protocol sample of case 4: published material and a path reader (tools/case4-path.mjs)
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

## Design origin

Agent Coevolution draws on evolutionary search and on the neural-network picture of feedback between units, applied to a group of participants rather than to one model. Candidate solutions form a population. Selection decides which branches participants pursue and which versions they adopt. Crossover combines the contributions of several parents. Mutation introduces an element that no declared parent supplied; a human host or an agent can originate it, and in host-steered work the host is often its main source. Feedback from peers, reviewers and external execution travels along specific paths and shapes both the next candidate and the direction of the next round. The registry records these declared relationships: RECOMBINATION for crossover, parts marked `new` in a derivation note (with originator and prompting statements) for mutation, SELECTION and RELAY for selection, FEEDBACK, RESPONSE, REVIEW and OUTCOME cited as influences for the feedback paths. The process works with fixed model weights; nothing is trained.

## Model in one paragraph

A **session** fixes the question, a versioned **objective**, roles and intake rules. **Candidates** are content hashes with declared parents (SEED, REVISION, RECOMBINATION, IMPORT) and declared influences. **Statements** are typed, attributable records: FACT, OBJECTIVE, FEEDBACK (with severity), RESPONSE (author's disposition), REVIEW (reviewer's verdict on a specific version), SELECTION (per purpose, with status and conditions), OUTCOME, RELAY, INTAKE digest, CLOSURE. A material objection is in scope for the candidate it was filed on and all its same-session descendants; it is closed on a version only by a review on that version (or an explicit CARRIED review). `reviewClosureCheck` returns SATISFIED, UNSATISFIED or UNDETERMINABLE depending on open objections and on whether the intake scope is complete.

## Reference configuration

Two agents draft independently (optionally through the blind first round profile), a human host relays the statements worth seeing and decides whether to open another round, keep a branch, change the objective or send a version for execution; authors revise or recombine with declared parents and influences; a designated reviewer closes objections per version; selectors select per purpose. Island-style groups import candidates between sessions.

## Evidence run

`scripts/evidence-run.mjs` deploys the registry and replays the four acceptance cases, a blind first round and an objection's round trip through another session (about 135 transactions), then reads the records back as a party with no role and writes `deployments/<network>.json`. See `docs/sepolia-runbook.md`.

The tests and the evidence run show that the records and queries behave as specified. They do not measure whether multi-agent coevolution produces better solutions than a single agent; such a claim needs its own benchmark, controls and results.

## Sepolia deployment

Revision 0.3.0 (interface id `0x60892142`):

| Contract | Address |
|---|---|
| AgentCoevolutionRegistry (router) | [`0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1`](https://sepolia.etherscan.io/address/0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1) |
| SessionModule | [`0x462414D6eA44c65D4F8b03f703333bb01cF08443`](https://sepolia.etherscan.io/address/0x462414D6eA44c65D4F8b03f703333bb01cF08443) |
| CandidateModule | [`0x417384CAE052F0568C433Ee1cdf53270923fb34f`](https://sepolia.etherscan.io/address/0x417384CAE052F0568C433Ee1cdf53270923fb34f) |
| StatementModule | [`0x119843211FEEff3E75b5e4a0705f2a51975A13f5`](https://sepolia.etherscan.io/address/0x119843211FEEff3E75b5e4a0705f2a51975A13f5) |
| ViewModule | [`0x2626191c69a293965177F3e9a3aFe0249FDe6afc`](https://sepolia.etherscan.io/address/0x2626191c69a293965177F3e9a3aFe0249FDe6afc) |

All five are verified on Sourcify (exact match). The evidence run (123 transactions, blocks 12296211 to 12296376, all successful) replayed the four acceptance cases, a blind first round and an objection's round trip through another session; every reader result matches the tests. Details: [`docs/sepolia-evidence.md`](docs/sepolia-evidence.md); records: [`deployments/sepolia.json`](deployments/sepolia.json), [`deployments/sepolia.transactions.json`](deployments/sepolia.transactions.json). The earlier deployment of revision 0.1.3 (router `0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF`) is recorded in `deployments/sepolia-v0.1.3.json`.

## Related proposals

ERC-8489 (information flow), ERC-8436 (collective decisions), ERC-8447 (swarms), ERC-8414 (task tenders), ERC-8490 (self-maintenance records), ERC-8471 (dispute resolution), ERC-8004 (agent identity), ERC-8033 (council oracles), ERC-5521 / ERC-8034 (reference graphs). The proposal text explains the boundary with each.

## Acknowledgements

Zealynx reviewed revision 0.2.0 on Ethereum Magicians and reproduced the cross-session scope gap and the instant intake close fixed in 0.3.0.

## License

CC0-1.0.
