# Changelog

## 0.1.1 (2026-12-05)

- No dependency on a clock standard. `requires` is now ERC-165 only. The registry no longer exposes `clock()` / `CLOCK_MODE()` and no longer reports a clock interface through ERC-165; every timepoint is `block.timestamp` as `uint48`, defined in the proposal text. `IAgentCoevolution` and its interface id `0xeab0a16a` are unchanged.
- Removed `contracts/interfaces/IERC6372.sol`; tests, vectors and assets README updated accordingly.
- Rationale: a short paragraph on block timestamps as the time base.
- Repository: README links the PR (ethereum/ERCs#2307); `docs/magicians-post.md` matches the posted first post; `docs/filing-steps.md` rewritten for the remaining steps.

## 0.1.0 (2026-12-05)

First package: proposal text (placeholder number 9999), `IAgentCoevolution` interface (id `0xeab0a16a`), reference registry, 45 Foundry-compatible tests, vectors, material schema, filing tools, evidence script rehearsed on a local node, Magicians first post, PR description, filing steps, Sepolia runbook, design notes, case 0 record.
