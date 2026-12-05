# Filing status and remaining steps

## Done

| Item | Where |
|---|---|
| Repository | https://github.com/garyyang-finchip/agent-coevolution |
| Magicians thread (discussions-to) | https://ethereum-magicians.org/t/draft-erc-agent-coevolution-verifiable-records-of-how-agents-derive-review-and-select-successive-candidate-solutions/30619 |
| Fork branch | `garyyang-finchip/ERCs:add-erc-agent-coevolution` |
| Pull request | https://github.com/ethereum/ERCs/pull/2307 |

## When an editor assigns the number N

1. Build the renumbered package and renumber the repository copy:

   ```
   python3 scripts/make-filing-package.py --number N \
     --discussions-to https://ethereum-magicians.org/t/draft-erc-agent-coevolution-verifiable-records-of-how-agents-derive-review-and-select-successive-candidate-solutions/30619 \
     --apply-repo
   ```

2. On the branch: delete `ERCS/erc-9999.md` and the folder `assets/erc-9999/`; upload `ERCS/erc-N.md` and `assets/erc-N/` from `ercs-pr-package/`.
3. In the repository: upload the renumbered files and delete the old `erc-9999` paths.
4. Retitle the PR to `Add ERC-N: Agent Coevolution` and the Magicians topic to `ERC-N: Agent Coevolution`.
5. After CI is green, reply inside the editor's number-assignment review conversation and resolve it there.

## Sepolia evidence

See `docs/sepolia-runbook.md`.
