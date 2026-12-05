# Case 0: the drafting of this proposal

The framework of Agent Coevolution was itself produced by the process it describes: a human host asked two agents, an advisor and an executor, the same question, each answered without sight of the other, the host relayed the executor's draft to the advisor, and the advisor's second round recombined the two into the framework that v0.1 implements.

`record.json` records the case in the proposal's own terms: two SEED candidates (A0 advisor, B0 executor), one RECOMBINATION (A1), the host's RELAY, the material objections each draft raised against the other, the authors' dispositions, and the host's SELECTION of A1 for the v0.1 implementation. The working text is Chinese-language material held by the host outside this repository; the record carries only its content hashes.

What the record shows:

- **A design change with a traceable origin.** The executor's first draft required a commit-reveal round 0 for every session. The advisor's second round kept the mechanism but moved it into a profile, with open starts allowed in the kernel. That is statement S3 (objection) and S4 (PARTIAL response), and it is the rule the reference implementation now follows.
- **Convergent requirements.** Both first drafts, written independently, required that an author's "fixed", a reviewer's "verified" and a consumer's "adopted" be three separate facts.
- **What the host brought in.** The starting thesis (selection, crossover and mutation, with group-level feedback, and the host as the main source of new elements and direction) and the name (S1) came from the host, not from either draft. Case 4 shows the same role in a full loop, where a host-originated element enters the next generation and is marked as new.
- **The limit of an open-start record.** No commitment was registered before the drafts were written, so independence is asserted by the host's relay, not proven. The blind first round profile exists for sessions that need the proof; the evidence run exercises it on-chain.

The record is informative. It is not part of the ethereum/ERCs filing package.
