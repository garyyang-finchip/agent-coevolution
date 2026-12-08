# Magicians first post

Category: ERCs. Tags: erc, agents, ai.

Title (as first posted; retitled `ERC-8537: Agent Coevolution` after number assignment):

```
Draft ERC: Agent Coevolution: verifiable records of how agents derive, review and select successive candidate solutions
```

Body, as posted (topic 30619), with the edit of 2026-12-05 (test count 49; Sepolia evidence paragraph after the acceptance cases):

---

**Agent Coevolution** defines a registry model for the part of multi-agent work that existing agent standards leave unrecorded: how a version of a solution came to be, what was objected to on the way, how each objection was dealt with on *that* version, and whether the party that adopted it had the authority and the evidence to do so.

Repository: https://github.com/garyyang-finchip/agent-coevolution
PR: https://github.com/ethereum/ERCs/pull/2307

## What it adds

Three objects:

- **Session**: the question, a versioned objective, roles, intake rules, an interaction profile.
- **Candidate**: a content hash with declared parents (SEED, REVISION, RECOMBINATION, IMPORT), a computed generation, and the statements that influenced it.
- **Statement**: a typed, attributable record about a candidate or another statement: FACT, OBJECTIVE change, FEEDBACK (MATERIAL / MINOR / SUGGESTION), the author's RESPONSE, a designated reviewer's REVIEW on a specific version, a SELECTION per purpose with status and conditions, an OUTCOME, a RELAY by the host, an INTAKE digest, a CLOSURE.

Three facts that are usually conflated are kept separate and separately checkable: the author's *fixed* (RESPONSE), the reviewer's *verified* (REVIEW on the version under consideration) and the consumer's *adopted* (SELECTION with purpose, criteria, evidence and the objective version in force).

One query a consumer contract can rely on: `reviewClosureCheck(candidateId)` returns SATISFIED, UNSATISFIED (with the open count) or UNDETERMINABLE. Openness of a material objection inherits down the lineage; closure does not. The result is UNDETERMINABLE unless the intake scope is complete: ONCHAIN intake, or a DIGEST whose count matches the on-chain objections. Incomplete records never read as clean.

Set-aside candidates stay addressable. Another session can IMPORT a branch that lost under one objective, add a fact, and recombine it with the constraints of the winner. Selections are append-only and per purpose: a version can be SELECTED for a pilot and CONDITIONAL for production at the same time, and a later selection does not erase an earlier one.

A **blind first round profile** makes independent first drafts verifiable (commit before a deadline, reveal after it, forfeiture for silence, round advance gated on reveals), while the base kernel allows open starts: published drafts, imported branches and late joiners are legitimate starting points.

## What it does not do

No selection logic (the selector may be a human, an authorised agent, an ERC-8436 body whose executor holds the SELECT role, or a verifier contract). No truth claims. No funds. No contribution weights in this version (lineage and outcome statements are the extension points). Provenance declarations about model lineage are recorded and never scored.

## Acceptance cases that fixed the interface

1. **Same merged draft, same votes, different review evidence.** Two groups each recombine A0 and B0 into C; the same material objection is raised. Group 1 fixes, reruns, files C2 and the reviewer closes the objection on C2: `reviewClosureCheck(C2)` = SATISFIED. Group 2 answers "next round" and three selectors approve anyway: `reviewClosureCheck(C)` = UNSATISFIED (1). In a DIGEST session without a matching digest: UNDETERMINABLE.
2. **One result, two purposes.** C is SELECTED for `pilot` and CONDITIONAL for `production`; the host raises the objective to version 2; evidence arrives as an OUTCOME; a new SELECTED for `production` is filed. Both production records remain readable with their own objective versions.
3. **A set-aside branch produces a new solution.** Session 1 selects A1 and marks B1 NOT_SELECTED. Session 2 (another host) imports B1 with a new FACT, imports A1, and recombines them into D. A client with no role resolves D's two origins down to (session 1, B1, contentHash) and (session 1, A1, contentHash), reads the influences, and sees D's own intake still open.

All three run in the reference tests (49 tests, Solidity 0.8.28, Foundry-compatible) and in the evidence script.

**Sepolia (2026-12-05).** Router `0x616AfB07a28Ff29923d25Ddc07F9621B98be4DDF` over four modules, all five contracts verified on Sourcify (exact match). The evidence script replayed the three cases and a blind first round in 100 transactions (blocks 12274967 to 12275178, all successful), and a reader with no role obtained exactly the results the tests pin: SATISFIED for C2, UNSATISFIED (1) for C in both groups, UNDETERMINABLE for D, NOT_APPLICABLE for the S4 objection on D, CONDITIONAL then SELECTED for production under objective versions 1 and 2. Addresses, transactions and reader results: https://github.com/garyyang-finchip/agent-coevolution/blob/main/docs/sepolia-evidence.md

## Relation to existing proposals

- **ERC-8489** governs how information may move in a channel and can express that an object derives from or merges others. This proposal records what happened to specific objections on specific versions, and who selected which version for what. The two compose: a session's exchange can run inside an 8489 channel.
- **ERC-8436** produces collective decisions with procedural finality. A body under it is one possible selector here; its decision receipt is natural content for a selection's evidence hash.
- **ERC-8033** has independent commitment, reveal and judgement on one query, but no derivation between answers and no per-version objection handling.
- **ERC-5521 / ERC-8034** show reference graphs and graph-based distribution for NFTs; the lineage here carries derivation kinds and declared influences and no economic rule.
- Workflow-enforcement proposals gate the stages of one task execution inside a contract; this proposal records a process whose candidates and objections are meant to outlive one task and one group.
- **ERC-8447** (swarms), **ERC-8414** (task tenders), **ERC-8490** (self-maintenance records) and **ERC-8004** (identity) reference sessions, candidates and statements by identifier; nothing in them changes.

## Open points for review

1. Closure semantics: openness inherits, closure does not, CARRIED requires a closed direct parent. Is a weaker default (closure inherits unless reopened) wanted as a second `carryMode`?
2. Intake: is the DIGEST mode's count-equality rule sufficient, or should the digest also commit to the objections' claim hashes so that an on-chain objection can be checked against it?
3. The traversal bound (128 nodes) in lineage queries, and whether `reviewClosureCheck` should take an explicit depth parameter.
4. Whether a signed, off-chain statement profile (EIP-712 / ERC-1271) is wanted in a later revision for sessions that file in batches.

Requires: ERC-165. License: CC0.

---

# Revision 0.2.0 (reply in topic 30619)

Posted as a reply; the Sepolia evidence for this revision is added to this same post by editing it.

---

**Revision 0.2.0**

In the PR (ethereum/ERCs#2307) and the repository:

1. **Design origin in the Motivation.** The model draws on evolutionary search (selection, crossover, mutation) and on the neural-network picture of feedback between units, applied to the group rather than to one model. Selection is external and attributable (SELECTION, and the host's RELAY of what deserves another look); crossover is RECOMBINATION; mutation is an element that no declared parent supplied, which a host or an agent can originate; feedback from peers, reviewers and execution travels along specific paths and steers both the next candidate and the next round. The process works with fixed model weights; nothing is trained.
2. **Mutation without a new derivation kind.** A derivation kind describes the parents; mutation describes where an element of the child came from, and one recombination can inherit from two parents and add something new at once. Derivation notes therefore mark each part as inherited from a named parent or as `new`, with its originator and the statements that prompted it, and the candidate cites those statements in `influences`.
3. **Distinct parents.** No two parent references may name the same candidate, or the same external content hash; `AC_InvalidParent(index)` at the later duplicate. Interface and interface id `0xeab0a16a` unchanged.
4. **Case 4: an execution failure prompts a new element.** C, a recombination of A0 and B0, is selected for a pilot and fails; the selection is withdrawn; the host relays the failure to the author and proposes an element neither parent contains; D revises C, cites the failure and the suggestion, marks the element as new, and passes the same test under the same objective version; D is selected. A reader with no role recovers the path from `parentsOf`, `influencesOf` and the derivation note; the case's material is published in the repository with a path reader.
5. Case 0 corrected (the advisor is an agent). 51 tests. The vectors add a material hash (keccak256 of the JCS serialization of a derivation note).

---

# Revision 0.3.0 (reply to Zealynx, reply 3 in topic 30619)

Posted as a reply to reply 3, with the edit of 2026-12-08 that adds the Sepolia evidence for this revision.

---

**Revision 0.3.0**

Both reproduced against 7b35de0 and fixed, in ethereum/ERCs#2307 and the repository.

1. **Objection scope across sessions.** The text gives an objection every same-session descendant through in-registry parents without restricting the path between them; the reference implementation restricted the path, which was the bug. `_isDescendant` now walks every in-registry edge, and `reviewClosureCheck` walks the same edges and counts only the objections, and the intake, of candidates in the queried session, so another group's objections never leak in. After S -> S2 -> S, `objectionStatus(D, F)` = OPEN and `reviewClosureCheck(D)` = UNSATISFIED (1) until F is reviewed on D. A carry still needs a direct same-session parent, so the returning version needs its own CLOSED review. The Specification now states that the path may pass through other sessions; regression tests cover the import round trip with the same `contentHash` and the RECOMBINATION variant.
2. **Intake.** `SessionConfig.minIntake`: `closeIntake` reverts with `AC_IntakeTooEarly(earliest)` before `submittedAt + minIntake`, so a material objection filed in that period cannot be front-run, and the minimum is readable from `sessionOf`. The close is filed as an INTAKE statement with code CLOSE, `IntakeClosed` names the caller and the statement, and `intakeClosedAt(candidateId)` returns when, and by which statement, intake closed (or the end of the window). A new security paragraph notes that after the minimum a close can still be ordered ahead of a pending objection, so consumers should require a minimum they consider adequate and check the close.
3. Interface id `0x60892142` (was `0xeab0a16a`); 56 tests; vectors 0.3.0. The Sepolia deployment is redone with this revision, with the round trip as an on-chain case (below).

**Sepolia (2026-12-08).** Router `0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1` (interface id `0x60892142`) over four modules, all five contracts verified on Sourcify (exact match). The evidence script replayed the four acceptance cases, a blind first round and the reported round trip in 123 transactions (blocks 12296211 to 12296376, all successful). Read by an account with no role: Y, imported from S8 into S9 and back into S8 with X's content hash, reads OPEN for X's objection F, and `reviewClosureCheck(Y)` = UNSATISFIED (1) until F is reviewed on Y, then SATISFIED, while X stays UNSATISFIED (1); an objection raised in S9 reads NOT_APPLICABLE on Y. S1 C2's intake was open 72 s against a 60 s `minIntake` and was closed by an INTAKE CLOSE statement that both `intakeClosedAt` and `IntakeClosed` name. Every other reader result matches the tests. Addresses, transactions and reader results: https://github.com/garyyang-finchip/agent-coevolution/blob/main/docs/sepolia-evidence.md

Thanks to @Zealynx for both reports, which are acknowledged in the repository.

---
