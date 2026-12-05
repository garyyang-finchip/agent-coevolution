# Filing status

| Item | Where |
|---|---|
| Number | ERC-8537 |
| Repository | https://github.com/garyyang-finchip/agent-coevolution |
| Magicians thread (discussions-to) | https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619 |
| Fork branch | `garyyang-finchip/ERCs:add-erc-agent-coevolution` |
| Pull request | https://github.com/ethereum/ERCs/pull/2307 |

## Rebuilding the filing package

```
python3 scripts/make-filing-package.py --discussions-to https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619
```

writes `ercs-pr-package/` (`ERCS/erc-8537.md` and `assets/erc-8537/`) and runs the pre-flight checks.

## After the PR merges

Later revisions go to ethereum/ERCs as `Update ERC-8537: ...` pull requests from a fresh branch cut from upstream master.

## Sepolia evidence

See `docs/sepolia-runbook.md`.
