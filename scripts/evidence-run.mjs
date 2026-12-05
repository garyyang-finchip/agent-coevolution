#!/usr/bin/env node
// Agent Coevolution: reference evidence run (Node wrapper around scripts/evidence-core.mjs).
//
// Usage:
//   RPC_URL=https://... DEPLOYER_KEY=0x... node scripts/evidence-run.mjs [--network sepolia]
//
// Optional environment:
//   REGISTRY=0x...     reuse an already deployed registry
//   FAUCET_KEY=0x...   local rehearsal only: funds the deployer from this key
//   ACTOR_FUND=0.006   ether sent to an actor whenever it drops below ACTOR_MIN (default 0.006 / 0.004)
//   LOCAL=1            local rehearsal: advance time with evm_increaseTime instead of waiting
//
// Actor keys are derived from the deployer key and never written to disk. Records are
// written to deployments/<network>.json and deployments/<network>.transactions.json.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";
import { runEvidence } from "./evidence-core.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const network = args.includes("--network") ? args[args.indexOf("--network") + 1] : "sepolia";
if (!process.env.RPC_URL || !process.env.DEPLOYER_KEY) {
  console.error("RPC_URL and DEPLOYER_KEY are required");
  process.exit(1);
}
const build = (n) => JSON.parse(readFileSync(join(root, "deployments", "build", `${n}.json`), "utf8"));
const artifacts = { abi: build("client-abi").abi };
for (const n of ["SessionModule", "CandidateModule", "StatementModule", "ViewModule", "AgentCoevolutionRegistry"]) artifacts[n] = build(n);

const { record, transactions } = await runEvidence({
  ethers,
  provider: new ethers.JsonRpcProvider(process.env.RPC_URL),
  deployerKey: process.env.DEPLOYER_KEY,
  artifacts,
  network,
  local: process.env.LOCAL === "1",
  faucetKey: process.env.FAUCET_KEY,
  registry: process.env.REGISTRY,
  actorFund: process.env.ACTOR_FUND,
  actorMin: process.env.ACTOR_MIN,
});
mkdirSync(join(root, "deployments"), { recursive: true });
writeFileSync(join(root, "deployments", `${network}.json`), JSON.stringify(record, null, 2) + "\n");
writeFileSync(join(root, "deployments", `${network}.transactions.json`), JSON.stringify(transactions, null, 2) + "\n");
console.log(`records written to deployments/${network}.json`);
