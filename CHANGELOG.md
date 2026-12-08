# Changelog

## 0.3.1 (2026-12-08)

Repository only; the proposal text, `assets/erc-8537/` and the contracts are unchanged from 0.3.0.

- Sepolia evidence for revision 0.3.0. The router and the four modules are deployed (router `0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1`) and verified on Sourcify with exact matches. The four acceptance cases, a blind first round and an objection's round trip through another session were replayed in 123 transactions (blocks 12296211 to 12296376, all successful), and every reader result matches the tests: the returning version reads OPEN for its ancestor's objection and UNSATISFIED (1) until reviewed, and S1 C2's intake was open 72 s with a 60 s minimum and closed by an INTAKE CLOSE statement. Updated: `deployments/sepolia.json`, `deployments/sepolia.transactions.json`, `docs/sepolia-evidence.md`, README address table.
- The records of the 0.1.3 run are kept as `deployments/sepolia-v0.1.3.json` and `deployments/sepolia-v0.1.3.transactions.json`.
- `docs/sepolia-runbook.md`: keyless runs from a plan whose local accounts mirror the live nonces and balances, broadcast as raw transactions with a simulation before each. `docs/filing-steps.md`: evidence status. `docs/magicians-post.md`: the evidence paragraph of the 0.3.0 reply.

## 0.3.0 (2026-12-08)

Revision after review by Zealynx on Ethereum Magicians (topic 30619, reply 3), which reproduced two problems against 0.2.0.

- Objection scope across sessions. An open objection no longer drops off when its candidate leaves the session and comes back. `_isDescendant` walks every in-registry parent edge, in any session; scope keeps the same-session condition on the two endpoints, so a candidate imported into another session and imported back, or recombined from another group's revision, inherits its ancestor's objections. `reviewClosureCheck` walks the same edges and counts only objections, and intake, of candidates in the queried session; candidates of other sessions are passed through. A carry still needs a direct same-session parent, so a candidate whose path leaves the session needs its own CLOSED review. Proposal text: the scope paragraph, `isDescendant`, step 1 of the closure check, a rationale paragraph and the round-trip test case.
- Inspectable intake. `SessionConfig.minIntake` (seconds): `closeIntake` reverts with the new error `AC_IntakeTooEarly(earliest)` before `submittedAt + minIntake`, and `openSession` rejects a minimum above a non-zero `intakeWindow`. `closeIntake` files an INTAKE statement with the new code CLOSE (2) and returns its id; `IntakeClosed` names the caller and the statement; the new view `intakeClosedAt(candidateId)` returns when intake closed and by which statement (or the window's end with statement 0). Proposal text: config table, statement table, Intake section, a rationale paragraph and a security paragraph.
- Interface: the `SessionConfig` tuple, `closeIntake`'s return value, the `IntakeClosed` event and `intakeClosedAt` change it; interface id `0x60892142` (was `0xeab0a16a`). Vectors 0.3.0 (interface id, selectors, event topic, the new error, the CLOSE code).
- Tests: 56 (+5): `test_roundTrip_importBackKeepsTheObjection`, `test_roundTrip_recombinationFromAnotherGroupKeepsTheObjection`, `test_minIntake_closeWaitsAndIsFiledAsStatement`, `test_minIntake_cannotExceedWindow`, `test_intakeClosedAt_reportsWindowExpiry`.
- Evidence run: every session sets a 60 s minimum intake and `closeIntake` waits for it; a round trip (sessions 8 and 9) replays the reported scenario on-chain; reader checks cover the intake close and the round trip. Case 4 material regenerated (the CLOSE statements shift statement identifiers).

## 0.2.0 (2026-12-05)

Revision of the proposal after review of how the text carries its design origin.

- Proposal text, Motivation: the design origin is stated in full. The model draws on evolutionary search (selection, crossover, mutation) and on the neural-network picture of feedback between units, applied to a group rather than to one model; mutation is an element that no declared parent supplied, which a host or an agent can originate; feedback travels along specific paths and steers both the next candidate and the next round; the process works with fixed model weights.
- Proposal text, Specification: parent references must be distinct (no two in-registry parents with the same candidate id, no two external parents with the same content hash), reverting with `AC_InvalidParent(index)` at the later duplicate. Derivation notes mark each part as inherited from a parent or `new`; a new part should name its originator and the statements that prompted it, and the candidate should list them in `influences`. The reference configuration lets the host contribute an element neither draft contains.
- Proposal text, Rationale: "Mutation is a property of content, not of lineage" (why there is no MUTATION derivation kind) and "Distinct parents". Test Cases: case 4, an execution failure prompting a new element, retested under the same objective version; duplicate-parent cases; a material-hash vector. Test count 51.
- Reference implementation: `CandidateModule` rejects duplicate parents. Interface, interface id `0xeab0a16a`, events and errors are unchanged. Tests: `test_parentsMustBeDistinct`, `test_case4_failurePromptsNewElement_retestedUnderSameObjective`.
- Schema: derivation-note parts gain optional `origin` and `promptedBy`. Vectors: version 0.2.0 and `materialHashes` (keccak256 of the RFC 8785 serialization of a derivation note with a part marked `new`); all other vectors unchanged.
- Evidence run: case 4 runs as session 6 on published material (`examples/case-4-failure-to-new-element/`, filled and hashed by the run), the blind first round moves to session 7 with 600 s windows on live networks, and the reader checks cover case 4. New `tools/case4-path.mjs` recovers the case 4 path from the chain and checks every hash against the material.
- Case 0: the advisor is an agent, not a human, which also matches the recorded interaction profile (two agents, host-relayed); the host's starting thesis is recorded.
- README: a design-origin section, and a note that the tests and the evidence show record semantics, not a quality gain of multi-agent over single-agent work. Design notes: origin rewritten with the same terms.

## 0.1.4 (2026-12-05)

Repository only; the proposal text, `assets/erc-8537/` and the contracts are unchanged from 0.1.3.

- Sepolia evidence. The router and the four modules are deployed (router `0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF`) and verified on Sourcify with exact matches. The three acceptance cases and a blind first round were replayed in 100 transactions (blocks 12274967 to 12275178, all successful), and every reader result matches the tests. New: `deployments/sepolia.json`, `deployments/sepolia.transactions.json`, `docs/sepolia-evidence.md`; README address table.
- `scripts/evidence-core.mjs`: a gas estimate rejected by a lagging node behind a load-balanced endpoint is retried after the next block (with the signer's nonce counter reset), and the reader checks wait two blocks. The Sepolia run stopped at transaction 80 for this reason before the fix; how it was completed is in `docs/sepolia-evidence.md`.
- `docs/sepolia-runbook.md`: observed gas and fees, the retry, and keyless browser runs. `docs/filing-steps.md`: evidence status.

## 0.1.3 (2026-12-05)

- Reference registry split into a router and four modules (`SessionModule`, `CandidateModule`, `StatementModule`, `ViewModule`) over one shared storage layout (`CoevolutionStorage`), dispatched by delegatecall with immutable module addresses. On Sepolia the single 16 KB contract estimated at 25.0 M gas to deploy, above the 16,777,216 per-transaction cap; the largest unit now has 5.9 KB of runtime bytecode. Interface, behaviour, interface id `0xeab0a16a`, selectors and events are unchanged.
- Custom errors moved to `ICoevolutionErrors`; tests reference them there. New `test/Router.t.sol` (4 tests): every interface function is routed and the routed selectors XOR to the interface id; unknown selectors revert; the constructor requires module code; module storage is never used. 49 tests in total.
- Evidence run split into `scripts/evidence-core.mjs` (environment-independent; runs in Node or a browser page) and the Node wrapper `scripts/evidence-run.mjs`; it deploys the four modules and the router, takes live gas estimates with a 20 percent margin capped below 2^24, and widens the blind-round windows on live networks to 300 s each.
- `tools/build-artifacts.mjs` writes `deployments/build/` (one artifact per deployable contract, `client-abi.json`, standard JSON input).
- Proposal text: Reference Implementation section and a Security Considerations paragraph on the module layout; test count 49.

## 0.1.2 (2026-12-05)

- Number assigned: ERC-8537. `ERCS/erc-9999.md` is now `ERCS/erc-8537.md`, `assets/erc-9999/` is now `assets/erc-8537/`, and every reference in the proposal, contracts, tests, vectors, scripts and docs follows. `discussions-to` points to the retitled Magicians topic (same topic id 30619).
- `scripts/make-filing-package.py` detects the repository's current number, so it runs without `--number` after renumbering; `--apply-repo` also renumbers contracts and tests.
- No change to the registry's behaviour, interface or interface id.

## 0.1.1 (2026-12-05)

- No dependency on a clock standard. `requires` is now ERC-165 only. The registry no longer exposes `clock()` / `CLOCK_MODE()` and no longer reports a clock interface through ERC-165; every timepoint is `block.timestamp` as `uint48`, defined in the proposal text. `IAgentCoevolution` and its interface id `0xeab0a16a` are unchanged.
- Removed `contracts/interfaces/IERC6372.sol`; tests, vectors and assets README updated accordingly.
- Rationale: a short paragraph on block timestamps as the time base.
- Repository: README links the PR (ethereum/ERCs#2307); `docs/magicians-post.md` matches the posted first post; `docs/filing-steps.md` rewritten for the remaining steps.

## 0.1.0 (2026-12-05)

First package: proposal text (placeholder number 9999), `IAgentCoevolution` interface (id `0xeab0a16a`), reference registry, 45 Foundry-compatible tests, vectors, material schema, filing tools, evidence script rehearsed on a local node, Magicians first post, PR description, filing steps, Sepolia runbook, design notes, case 0 record.
