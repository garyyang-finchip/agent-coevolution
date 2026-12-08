# Filing status

| Item | Where |
|---|---|
| Number | ERC-8537 |
| Repository | https://github.com/garyyang-finchip/agent-coevolution |
| Magicians thread (discussions-to) | https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619 |
| Fork branch | `garyyang-finchip/ERCs:add-erc-agent-coevolution` |
| Pull request | https://github.com/ethereum/ERCs/pull/2307 |
| Sepolia evidence | revision 0.3.0: router `0xE42794EdD1E30497f98d803fCb55Ae3CEc0726B1`, `docs/sepolia-evidence.md` |

## Rebuilding the filing package

```
python3 scripts/make-filing-package.py --discussions-to https://ethereum-magicians.org/t/erc-8537-agent-coevolution/30619
```

writes `ercs-pr-package/` (`ERCS/erc-8537.md` and `assets/erc-8537/`) and runs the pre-flight checks.

## After the PR merges

Later revisions go to ethereum/ERCs as `Update ERC-8537: ...` pull requests from a fresh branch cut from upstream master.

## Sepolia evidence

Done for revision 0.3.0 on 2026-12-08 (earlier run of 0.1.3 on 2026-12-05): `docs/sepolia-evidence.md`. To run it again, see `docs/sepolia-runbook.md`.
