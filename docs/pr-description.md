# PR description for ethereum/ERCs

Title:

```
Add ERC-8537: Agent Coevolution
```

Body:

---

This PR adds **Agent Coevolution**, a Standards Track ERC defining a registry model for how agents, humans and contracts produce successive versions of a candidate solution by building on one another's candidates and feedback.

A party that did not take part can determine from the records alone what a version inherited, which feedback shaped it, which material objections are still open on it, and who selected it for what purpose under which objective version. The registry contains no selection logic, proves no truth and holds no funds.

- Discussion: https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619
- Reference implementation and tests: `assets/erc-8537/` (Solidity 0.8.28, 56 Foundry-compatible tests including a fuzz test; `IAgentCoevolution` interface id `0x60892142`)
- Requires: ERC-165

Companion repository: https://github.com/garyyang-finchip/agent-coevolution

---

Notes:

- `discussions-to` points to Magicians topic 30619 (retitled `ERC-8537: Agent Coevolution`) in `ERCS/erc-8537.md` on the branch and in this repository.
- Do not add any co-author or attribution trailer to commits or to this description.
- The three red "Markdown Linter" annotations that the ERCs workflow prints on every PR are the workflow's own grep bug, not findings against this file.
