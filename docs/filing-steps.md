# Filing steps

The order used for the earlier proposals in this line: repository, Magicians thread, discussions-to, fork branch, PR, number, renumbering, Sepolia evidence.

## 1. Publish the repository

Create `github.com/garyyang-finchip/agent-coevolution` (public, CC0-1.0 via the license picker or the included `LICENSE`) and upload this package as delivered, with the repository's own directory layout. `node_modules/`, `lib/`, `artifacts/`, `cache/` and `ercs-pr-package/` are not part of the upload.

## 2. Post the Magicians thread

Post `docs/magicians-post.md` (title and body) in the ERCs category. Note the topic URL, which ends in a numeric id.

## 3. Set discussions-to and build the filing package

```
python3 scripts/make-filing-package.py --discussions-to https://ethereum-magicians.org/t/<slug>/<id>
```

This writes `ercs-pr-package/` (ERCS/erc-9999.md and assets/erc-9999/...), runs the pre-flight checks (English only, no backticked proposal references, asset links as ../assets/eip-9999/, description length, discussions-to pattern) and prints a SHA-256 manifest. Also paste the same URL into `ERCS/erc-9999.md` in the repository (the script edits the package copy only unless `--apply-repo` is used with a number).

## 4. Cut the fork branch from upstream master

On `github.com/ethereum/ERCs`, use "Create new file" on master with path `ERCS/erc-9999.md`, paste the package file, choose "Propose changes" and name the branch `add-erc-agent-coevolution`. This builds the branch in the fork from upstream master. Verify with the compare URL that the branch differs from upstream only by the new file. Do not reuse the fork's master.

## 5. Upload the assets

On the branch, upload `assets/erc-9999/` from the package (contracts, contracts/interfaces, test, vectors, schemas, README.md). Check the compare view: upstream master plus exactly the package files.

## 6. Open the PR

Title `Add ERC: Agent Coevolution`, body from `docs/pr-description.md` with the topic id filled in. Expected CI: eipw green; HTMLProofer green (asset links use the eip- prefix); the three red "Markdown Linter" annotations are the workflow's known false positives.

## 7. Add the PR link to the Magicians first post

Edit the first post: replace "PR: (to be added after filing)" with the PR URL.

## 8. After the number is assigned

```
python3 scripts/make-filing-package.py --number N --discussions-to https://ethereum-magicians.org/t/<slug>/<id> --apply-repo
```

- Branch: delete `ERCS/erc-9999.md` and `assets/erc-9999/`, upload `ERCS/erc-N.md` and `assets/erc-N/` from the new package; verify byte-exact against the manifest.
- Repository: upload the renumbered files (the script renames them in place and rewrites references); delete the old `erc-9999` paths.
- Retitle the PR to `Add ERC-N: Agent Coevolution` and the Magicians topic to `ERC-N: Agent Coevolution`.
- Answer the editor's number-assignment review conversation after CI is green, inside that conversation, and resolve it.

## 9. Sepolia evidence

See `docs/sepolia-runbook.md`. The evidence reply goes into the Magicians thread once the records are in the repository.
