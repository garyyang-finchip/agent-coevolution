# Design notes and decision log

This file records why the kernel looks the way it does, so that reviewers can see which alternatives were considered. The proposal text is normative; these notes are not.

## Origin

The model was abstracted from a working practice: two agents answer the same question independently, a human host reads both, relays to each the specific points worth seeing, and the exchange runs for two or three rounds. The host supplies facts the agents did not have, changes the acceptance bar when the first answers reveal that it was set wrong, decides which disagreement deserves another round, and sends versions out for execution. The resulting version is usually one that none of the three proposed at the start.

The host's starting thesis names the two sources of the idea. From genetic algorithms: selection, crossover and mutation, where the exchange between two agents produces crossover and mutation and the host is the main source of mutation and of direction. From neural networks: feedback passed along the path between participants, which over many agents behaves like a distributed feedback network. In the model's terms: candidates are the population; selection is external and attributable (the host's relays decide what is worth another look, selectors decide what is adopted); recombination with declared parents is crossover; an element that no declared parent supplied is a mutation, marked `new` in the derivation note together with its originator and the statements that prompted it; host-supplied facts, imported branches and late joiners are migration; outcomes and objections travelling to specific participants are the feedback paths, and the next candidate cites them as influences. Nothing in this requires model weights to change; what evolves are candidates and, slowly, the search strategy. "Neural network" is an analogy for how signals travel between participants, not a claim that the registry trains anything.

There is no MUTATION derivation kind. A derivation kind describes the parents; mutation describes where an element of the child came from, and one recombination can inherit from two parents and add something new at once. Case 4 (v0.2.0) runs the loop end to end: an execution failure on a recombined version is relayed to its author, the host proposes an element neither parent had, the revision marks it as new and cites the failure, and the same test passes.

Public experiments on unguided multi-agent debate are mixed: weaker participants can pull the group below a single strong model, agents conform to the majority and to the participant that looks most capable, and identity labels bias how content is received. The systems that do get reliable gains from "LLM plus evolution" share one feature: the selection step is outside the generators. The kernel therefore fixes the shape (independent first drafts, attributable exchange, bounded rounds, external and attributable selection) and leaves the method open.

## Decision log

| # | Question | Decision | Reason |
|---|---|---|---|
| D1 | Positioning | Thin kernel: local rules per cell plus lineage records, extended with feedback disposition and conditional selection. | Parent hashes and comment hashes alone do not let a hand-over party answer "what still needs verification"; a collaboration method is not a standard. |
| D2 | Scope | v0.1 standardises the fast loop (candidates). What an agent writes into its own state afterwards is left to self-maintenance records, which may cite sessions, candidates and outcomes here. | Keeps the kernel small; the slow loop has its own proposal. |
| D3 | Selection | Selection rules external; selection records internal. Selector may be a human, an authorised agent, a collective body or a verifier contract. Parallel, conditional, deferred and no-convergence endings are legitimate. Author-as-selector is a session option, off by default. | The registry only has to make selection attributable. |
| D4 | Attribution | Outcome statements enter the kernel; numeric contribution shares do not. | A share computed by a rule is a policy; conflating it with evidence-backed contribution would mislead consumers. Lineage and outcomes are the extension points. |
| D5 | Independence | Blind first round shipped as a profile with strict commit / reveal / forfeiture; base kernel allows open starts. | Published drafts, imported branches and late experts are legitimate; where independence is claimed it must be checkable. |
| D6 | Name | Agent Coevolution. | "Co-" names the reciprocal influence that distinguishes the process from version control; "evolution" does not presume improvement. |

## Choices inside the kernel

**One statement ledger.** Facts, objective changes, feedback, responses, reviews, selections, outcomes, relays, intake digests and closures share one identifier space and one event. A reader can cite any of them precisely, and an influence list can mix them.

**Objective version versus fact.** "We have the logs from the new machine" adds evidence; "a stranger must finish unaided" changes what counts as success. The first is a FACT; the second creates a new objective version. Every candidate and statement records the version in force, so earlier selections keep their meaning.

**Openness inherits, closure does not.** A revision may reintroduce what its parent fixed. The default therefore reopens every inherited objection on each new version and asks a reviewer for a CLOSED or CARRIED statement on that version. CARRIED is cheap and requires that a direct parent held the closure.

**Intake determinability.** Without a defined intake scope, "no open objection" is unknowable, so the check returns UNDETERMINABLE. ONCHAIN intake makes the registry the scope; DIGEST lets an intake role attest the total received off-chain, with the check requiring the count to match what is on-chain.

**Selections append-only and per purpose.** A pilot and a production release are different decisions under possibly different objective versions. Several candidates may be selected for one purpose; withdrawal is a new statement. Consumers derive "current" by their own rule.

**Relays.** Selective relaying is a hosting act that steers the exchange (handing an agent one counterexample rather than the other agent's whole draft). Recording it makes the host's steering attributable and lets it be delegated later.

**Provenance declared, never scored.** Same-model participants are not marked as a lower-quality exchange: context differs, and different models may repeat one source.

**Block timestamps, no clock standard.** Every timepoint is `block.timestamp` as `uint48`, defined in the proposal itself. The kernel takes no dependency on a clock-interface standard: a required proposal that has not reached Final caps the status this proposal can reach, and a pluggable clock adds an interface without adding interoperability for sessions that run on wall-clock deadlines.

**Generation versus round.** Independent counters; late joiners can seed in later rounds; one round can produce several descendants.

**Router and modules in the reference implementation.** On networks that price code deposit and new storage several times higher than mainnet, a single 16 KB registry needs more gas to deploy than one transaction may carry. The reference registry is therefore a small router over four modules (sessions, candidates, statements, views) that share one storage layout and run by delegatecall. The address, the state, the interface and the interface id are those of one registry; the module addresses are immutable.

**Bounded traversal.** Lineage queries walk at most 128 nodes and return UNDETERMINABLE beyond that, so consumer contracts cannot be griefed by deep lineages.

## Alternatives considered and set aside

- A profile of the information-flow proposal instead of a separate ERC: rejected because two independent implementations would still have to agree on feedback disposition, per-version closure and purpose-bound selection, which that proposal does not define.
- A single "current winner" pointer per session: rejected; it forces one winner per round and discards diversity.
- Mandatory commit-reveal for every session: rejected in favour of a profile.
- Contribution weights per parent: deferred to a future attribution profile.
- Signed off-chain statements (EIP-712 / ERC-1271): deferred; listed as an open point for review.

## Case 0

The drafting of this proposal is recorded as the first real case under `examples/case-0-drafting/`: two first drafts (advisor and executor) written without sight of each other, relayed by the host, and a second advisor round that recombined them. The design change that the exchange produced is visible there: the executor's "mandatory blind first round for every session" became "open start in the kernel, strict blind profile where independence is claimed". No on-chain commitment was registered beforehand, so the case is recorded as a host-relayed two-draft case with open start, not as a blind round.
