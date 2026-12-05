#!/usr/bin/env python3
"""Build the ethereum/ERCs filing package for Agent Coevolution.

Builds the directory that goes onto the fork branch (ERCS/erc-N.md plus
assets/erc-N/...) from the repository, optionally renumbered and with the
discussions-to URL set, and checks the package against the rules that have cost
CI runs before:

  * no non-ASCII prose in any packaged file (English only);
  * no proposal reference inside backticks (eipw markdown-no-backticks);
  * asset links written as ../assets/eip-N/ (the ERCs site renames erc-* to eip-*);
  * description under 140 characters; discussions-to pointing at a Magicians topic.

Usage:
  python3 scripts/make-filing-package.py [--number N] [--discussions-to URL]
                                         [--out ercs-pr-package] [--apply-repo]

Without --number the package keeps the repository's current number. With
--number N --apply-repo the repository itself is renumbered as well (ERCS/,
assets/, contracts, tests, README and docs references).
"""
import argparse
import hashlib
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACEHOLDER = "9999"

PACKAGE_MAP = [
    # (source in repo, destination inside assets/erc-N/)
    ("contracts/IAgentCoevolution.sol", "contracts/IAgentCoevolution.sol"),
    ("contracts/AgentCoevolutionRegistry.sol", "contracts/AgentCoevolutionRegistry.sol"),
    ("contracts/CoevolutionStorage.sol", "contracts/CoevolutionStorage.sol"),
    ("contracts/ICoevolutionErrors.sol", "contracts/ICoevolutionErrors.sol"),
    ("contracts/modules/SessionModule.sol", "contracts/modules/SessionModule.sol"),
    ("contracts/modules/CandidateModule.sol", "contracts/modules/CandidateModule.sol"),
    ("contracts/modules/StatementModule.sol", "contracts/modules/StatementModule.sol"),
    ("contracts/modules/ViewModule.sol", "contracts/modules/ViewModule.sol"),
    ("contracts/interfaces/IERC165.sol", "contracts/interfaces/IERC165.sol"),
    ("test/Base.t.sol", "test/Base.t.sol"),
    ("test/Registry.t.sol", "test/Registry.t.sol"),
    ("test/AcceptanceCases.t.sol", "test/AcceptanceCases.t.sol"),
    ("test/BlindFirstRound.t.sol", "test/BlindFirstRound.t.sol"),
    ("test/Router.t.sol", "test/Router.t.sol"),
    ("assets/erc-{N}/vectors/vectors.json", "vectors/vectors.json"),
    ("assets/erc-{N}/schemas/coevolution-material.schema.json", "schemas/coevolution-material.schema.json"),
    ("assets/erc-{N}/README.md", "README.md"),
]

NON_ASCII = re.compile(r"[^\x00-\x7F]")
PROPOSAL_REF = re.compile(r"\b(?:EIP|ERC|eip|erc)-\d+\b")


def backticked_reference(line):
    """True if a proposal reference appears inside an inline code span of `line`."""
    parts = line.split("`")
    # odd indices are inside code spans when backticks are balanced
    if len(parts) % 2 == 0:
        return False
    return any(PROPOSAL_REF.search(seg) for seg in parts[1::2])


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def current_number():
    """Number of the proposal file currently in ERCS/ (9999 before assignment)."""
    names = [n for n in os.listdir(os.path.join(ROOT, "ERCS")) if re.match(r"^erc-\d+\.md$", n)]
    if len(names) != 1:
        raise SystemExit("expected exactly one ERCS/erc-N.md, found %s" % names)
    return names[0][4:-3]


def renumber_text(text, number, current):
    if number == current:
        return text
    text = re.sub(r"^eip: %s$" % current, "eip: %s" % number, text, flags=re.M)
    text = text.replace("eip-%s" % current, "eip-%s" % number)
    text = text.replace("erc-%s" % current, "erc-%s" % number)
    text = text.replace("ERC-%s" % current, "ERC-%s" % number)
    return text


def check_file(rel, text, number, errors):
    if NON_ASCII.search(text):
        for i, line in enumerate(text.splitlines(), 1):
            if NON_ASCII.search(line):
                errors.append("%s:%d non-ASCII character in packaged file" % (rel, i))
                break
    if rel.endswith(".md"):
        in_fence = False
        for i, line in enumerate(text.splitlines(), 1):
            if line.strip().startswith("```"):
                in_fence = not in_fence
                continue
            if not in_fence and backticked_reference(line):
                errors.append("%s:%d proposal reference inside backticks" % (rel, i))
    if rel.startswith("ERCS/"):
        m = re.search(r"^description: (.*)$", text, flags=re.M)
        if m and len(m.group(1)) > 140:
            errors.append("%s: description longer than 140 characters" % rel)
        for i, line in enumerate(text.splitlines(), 1):
            if "../assets/erc-" in line:
                errors.append("%s:%d asset link must use ../assets/eip-N/ (site renames erc-* to eip-*)" % (rel, i))
        m = re.search(r"^discussions-to: (.*)$", text, flags=re.M)
        if not m or not re.match(r"^https://ethereum-magicians\.org/t/[^/]+/[0-9]+$", m.group(1)):
            errors.append("%s: discussions-to must be a Magicians topic URL ending in the numeric id (use --discussions-to)" % rel)
        if re.search(r"^eip: %s$" % PLACEHOLDER, text, flags=re.M) and number != PLACEHOLDER:
            errors.append("%s: placeholder number still present" % rel)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--number", default=None)
    ap.add_argument("--discussions-to", default=None)
    ap.add_argument("--out", default="ercs-pr-package")
    ap.add_argument("--apply-repo", action="store_true")
    args = ap.parse_args()
    current = current_number()
    number = str(int(args.number)) if args.number else current

    out = os.path.join(ROOT, args.out)
    if os.path.exists(out):
        shutil.rmtree(out)

    erc_src = os.path.join(ROOT, "ERCS", "erc-%s.md" % current)
    erc_text = renumber_text(read(erc_src), number, current)
    if args.discussions_to:
        erc_text = re.sub(r"^discussions-to: .*$", "discussions-to: %s" % args.discussions_to, erc_text, flags=re.M)

    files = {}
    files["ERCS/erc-%s.md" % number] = erc_text
    for src, dst in PACKAGE_MAP:
        p = os.path.join(ROOT, src.replace("{N}", current))
        files["assets/erc-%s/%s" % (number, dst)] = renumber_text(read(p), number, current)

    errors = []
    for rel, text in files.items():
        check_file(rel, text, number, errors)

    manifest = []
    for rel, text in sorted(files.items()):
        write(os.path.join(out, rel), text)
        manifest.append("%s  %s" % (hashlib.sha256(text.encode("utf-8")).hexdigest(), rel))
    write(os.path.join(out, "MANIFEST.sha256"), "\n".join(manifest) + "\n")

    print("filing package written to %s (%d files)" % (out, len(files)))
    for line in manifest:
        print("  " + line)

    if args.apply_repo and number != current:
        # renumber the repository in place
        write(os.path.join(ROOT, "ERCS", "erc-%s.md" % number), erc_text)
        os.remove(os.path.join(ROOT, "ERCS", "erc-%s.md" % current))
        old_assets = os.path.join(ROOT, "assets", "erc-%s" % current)
        new_assets = os.path.join(ROOT, "assets", "erc-%s" % number)
        if os.path.exists(new_assets):
            shutil.rmtree(new_assets)
        shutil.move(old_assets, new_assets)
        rels = ["README.md", "docs/magicians-post.md", "docs/pr-description.md", "docs/filing-steps.md",
                "docs/design-notes.md", "docs/sepolia-runbook.md", "tools/vectors.mjs",
                "assets/erc-%s/README.md" % number, "assets/erc-%s/vectors/vectors.json" % number]
        for d in ("contracts", "test"):
            for dirpath, _, names in os.walk(os.path.join(ROOT, d)):
                rels += [os.path.relpath(os.path.join(dirpath, n), ROOT) for n in names if n.endswith(".sol")]
        for rel in rels:
            p = os.path.join(ROOT, rel)
            if os.path.exists(p):
                write(p, renumber_text(read(p), number, current))
        print("repository renumbered from ERC-%s to ERC-%s" % (current, number))

    if errors:
        print("\nCHECKS FAILED:")
        for e in errors:
            print("  - " + e)
        sys.exit(1)
    print("checks passed")


if __name__ == "__main__":
    main()
