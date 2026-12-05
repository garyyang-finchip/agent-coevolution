# Case 4: an execution failure prompts a new element

A protocol sample: the material below was written in advance and is replayed by the evidence run, so it demonstrates the records and the path a reader follows, not the quality of any agent's work. It shows, end to end, the part of the model that cases 1 to 3 do not: a selected version fails in execution, the failure travels back along a specific path, a new element that no parent contained enters the next generation, and the next generation is retested under the same conditions.

## What happens

| Step | Record | Material |
|---|---|---|
| Agent A drafts a manual with a recovery procedure; agent B drafts one with a per-step checklist. | two SEED candidates | `a0.json`, `b0.json` |
| A combines them: resume from the first unticked step. | C, RECOMBINATION of A0 and B0, generation 1 | `c.json`, `noteC.json` |
| The reviewer sends C to a pilot run. | SELECTION SELECTED for `pilot` | `selectionC.json` |
| The power is cut at the end of step 7. Step 7 had been ticked, its effect was lost, and the report showed every step finished. | OUTCOME FAILURE on C, against that selection; the selection is withdrawn | `outcomeC.json` |
| The host routes the failure to A and proposes what neither draft has: write a completion receipt only after a step's effect is checked, and let the report and the recovery read receipts. | RELAY to A; FEEDBACK SUGGESTION on C by the host; A responds ADOPTED | `suggestion.json` |
| A revises C. The note marks the receipts as new, originated by the host and prompted by the failure and the suggestion. | D, REVISION of C, generation 2, influences [failure, suggestion] | `d.json`, `noteD.json` |
| The same test passes. | OUTCOME SUCCESS on D, same objective version | `outcomeD.json` |
| D is adopted for the pilot. | SELECTION SELECTED, evidence the success | `selectionD.json` |

In evolutionary terms: selection sent C to execution and later adopted D; C is a crossover of A0 and B0; the receipts are a mutation whose origin is the host; the failed outcome, relayed to the author, is the feedback that steered the next generation.

## Reading the path as a third party

`tools/case4-path.mjs` starts from D on-chain, walks its parents and influences, and checks every hash it reads against the keccak256 of the RFC 8785 serialization of a file in `material/`:

```
RPC_URL=https://ethereum-sepolia-rpc.publicnode.com node tools/case4-path.mjs deployments/sepolia.json
```

It prints D's lineage down to the two seeds, the parts of each derivation note (the receipts appear as the one part from `new`, with its origin and the statements that prompted it), the failed and the successful outcome with their objective versions, the relay, and the pilot selections, and it exits non-zero on any mismatch.

## Files

- `material-template.json`: the material with placeholders for addresses and identifiers.
- `material/`: the envelopes as filled and hashed by the evidence run (participants are the run's accounts; parent references and statement identifiers are those the run produced). Each on-chain hash is keccak256 of the RFC 8785 serialization of one of these files.
