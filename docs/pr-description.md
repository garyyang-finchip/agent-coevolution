# PR description for ethereum/ERCs

Title:

```
Add ERC: Agent Coevolution
```

Body:

---

This PR adds **Agent Coevolution**, a Standards Track ERC defining a registry model for how agents, humans and contracts produce successive versions of a candidate solution by building on one another's candidates and feedback.

A party that did not take part can determine from the records alone what a version inherited, which feedback shaped it, which material objections are still open on it, and who selected it for what purpose under which objective version. The registry contains no selection logic, proves no truth and holds no funds.

- Discussion: https://ethereum-magicians.org/t/draft-erc-agent-coevolution-verifiable-records-of-how-agents-derive-review-and-select-successive-candidate-solutions/30619
- Reference implementation and tests: `assets/erc-9999/` (Solidity 0.8.28, 45 Foundry-compatible tests including a fuzz test; `IAgentCoevolution` interface id `0xeab0a16a`)
- Requires: ERC-165, ERC-6372

Companion repository: https://github.com/garyyang-finchip/agent-coevolution

---

Notes for the author when opening the PR:

- `discussions-to` is set to Magicians topic 30619 in `ERCS/erc-9999.md` on the branch and in this repository.
- Do not add any co-author or attribution trailer to commits or to this description.
- The three red "Markdown Linter" annotations that the ERCs workflow prints on every PR are the workflow's own grep bug, not findings against this file.
- After an editor assigns a number N: run `scripts/make-filing-package.py --number N --discussions-to <URL> --apply-repo`, replace the branch contents with the new `ercs-pr-package/` (delete the erc-9999 files), retitle the PR to `Add ERC-N: Agent Coevolution`, and retitle the Magicians topic to `ERC-N: Agent Coevolution`. Answer the editor's number-assignment note inside that review conversation after CI is green and resolve it there.
