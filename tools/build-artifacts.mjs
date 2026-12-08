// Writes deployments/build/: one artifact per deployable contract (abi, bytecode,
// deployedBytecode, compiler settings), the client ABI used by scripts and browsers
// (IAgentCoevolution + router functions + errors), and the standard JSON compiler input
// for source verification. Run after `npx hardhat build`.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "deployments", "build");
mkdirSync(out, { recursive: true });
const art = (p) => JSON.parse(readFileSync(join(root, "artifacts", "contracts", p), "utf8"));
const settings = { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun", viaIR: true };

const deployables = {
  SessionModule: "modules/SessionModule.sol/SessionModule.json",
  CandidateModule: "modules/CandidateModule.sol/CandidateModule.json",
  StatementModule: "modules/StatementModule.sol/StatementModule.json",
  ViewModule: "modules/ViewModule.sol/ViewModule.json",
  AgentCoevolutionRegistry: "AgentCoevolutionRegistry.sol/AgentCoevolutionRegistry.json",
};
for (const [name, p] of Object.entries(deployables)) {
  const a = art(p);
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ contractName: a.contractName, sourceName: a.sourceName, abi: a.abi, bytecode: a.bytecode, deployedBytecode: a.deployedBytecode, compiler: "solc 0.8.28+commit.7893614a", settings }, null, 1) + "\n");
  console.log(`${name.padEnd(26)} runtime ${(a.deployedBytecode.length - 2) / 2} bytes`);
}

// client ABI: interface functions and events, router functions, custom errors
const seen = new Set();
const abi = [];
for (const item of [...art("IAgentCoevolution.sol/IAgentCoevolution.json").abi, ...art(deployables.AgentCoevolutionRegistry).abi, ...art("ICoevolutionErrors.sol/ICoevolutionErrors.json").abi]) {
  if (item.type === "constructor" || item.type === "fallback") continue;
  const key = `${item.type}:${item.name}:${(item.inputs || []).map((i) => i.type).join(",")}`;
  if (seen.has(key)) continue;
  seen.add(key);
  abi.push(item);
}
writeFileSync(join(out, "client-abi.json"), JSON.stringify({ abi }, null, 1) + "\n");
console.log(`client-abi.json            ${abi.length} entries`);

// standard JSON input covering the contracts only
// Taken from the build that produced the deployable artifacts (their buildInfoId), so that
// the input always matches the bytecode above even when older builds are still on disk.
const ids = new Set(Object.values(deployables).map((p) => art(p).buildInfoId));
if (ids.size !== 1) throw new Error(`deployables come from different builds: ${[...ids].join(", ")}`);
const info = JSON.parse(readFileSync(join(root, "artifacts", "build-info", `${[...ids][0]}.json`), "utf8"));
const input = info.input;
input.sources = Object.fromEntries(Object.entries(input.sources).filter(([k]) => k.includes("/contracts/")));
writeFileSync(join(out, "standard-json-input.json"), JSON.stringify(input, null, 1) + "\n");
console.log(`standard-json-input.json   ${Object.keys(input.sources).length} sources`);
