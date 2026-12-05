#!/usr/bin/env node
// Recovers the path of case 4 from the on-chain records and the published material, as a
// party that never took part would: the final version D, its parent and grandparents, the
// statements D declares as influences, the derivation notes and their parts marked "new",
// and the outcomes before and after. Every hash read on-chain is checked against the
// keccak256 of the RFC 8785 (JCS) serialization of the matching file in material/.
//
// Usage:
//   RPC_URL=https://ethereum-sepolia-rpc.publicnode.com node tools/case4-path.mjs [deployments/sepolia.json]
//
// The record file supplies the registry address and the session and candidate identifiers.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const recordPath = process.argv[2] || join(root, "deployments", "sepolia.json");
const record = JSON.parse(readFileSync(recordPath, "utf8"));
const rpc = process.env.RPC_URL;
if (!rpc) throw new Error("RPC_URL is required");

function jcs(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(jcs).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + jcs(v[k])).join(",") + "}";
}
const dir = join(root, "examples", "case-4-failure-to-new-element", "material");
const material = {};
const byHash = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const v = JSON.parse(readFileSync(join(dir, f), "utf8"));
  const h = ethers.keccak256(ethers.toUtf8Bytes(jcs(v)));
  material[f.replace(/\.json$/, "")] = { value: v, hash: h };
  byHash[h] = f;
}
const named = (h) => {
  if (byHash[h]) return `material/${byHash[h]}`;
  if (h === ethers.ZeroHash) return "(none)";
  const n = BigInt(h);
  return n < 2n ** 32n ? `statement ${n}` : `${h} (no matching file)`; // a statement identifier as bytes32
};

const abi = JSON.parse(readFileSync(join(root, "deployments", "build", "client-abi.json"), "utf8")).abi;
const reg = new ethers.Contract(record.contracts.AgentCoevolutionRegistry.address, abi, new ethers.JsonRpcProvider(rpc));
const KIND = ["NONE", "FACT", "OBJECTIVE", "FEEDBACK", "RESPONSE", "REVIEW", "SELECTION", "OUTCOME", "RELAY", "INTAKE", "CLOSURE"];
const DER = ["SEED", "REVISION", "RECOMBINATION", "IMPORT"];
const CODE = { FEEDBACK: ["", "MATERIAL", "MINOR", "SUGGESTION"], OUTCOME: ["", "SUCCESS", "FAILURE", "INCONCLUSIVE"], SELECTION: ["", "SELECTED", "CONDITIONAL", "DEFERRED", "NOT_SELECTED", "WITHDRAWN"] };
const S = record.sessions.S6;
let failures = 0;
const expect = (ok, what) => { if (!ok) { failures++; console.log(`  MISMATCH: ${what}`); } };

async function describe(cid, depth) {
  const c = await reg.candidateOf(cid);
  const pad = "  ".repeat(depth);
  console.log(`${pad}candidate ${cid}: ${DER[Number(c.derivation)]}, generation ${c.generation}, author ${c.author}`);
  console.log(`${pad}  content ${named(c.contentHash)}`);
  console.log(`${pad}  note    ${named(c.noteHash)}`);
  expect(byHash[c.contentHash], `content of candidate ${cid} has no published file`);
  if (c.noteHash !== ethers.ZeroHash) {
    expect(byHash[c.noteHash], `note of candidate ${cid} has no published file`);
    const note = material[byHash[c.noteHash]?.replace(/\.json$/, "")]?.value;
    for (const part of note?.parts || []) {
      const tag = part.from === "new" ? "NEW" : `from ${part.from}`;
      console.log(`${pad}    [${tag}] ${part.what}${part.origin ? ` (origin ${part.origin}; prompted by ${JSON.stringify(part.promptedBy)})` : ""}`);
    }
  }
  const infl = await reg.influencesOf(cid);
  for (const sid of infl) {
    const st = await reg.statementOf(sid);
    const kind = KIND[Number(st.kind)];
    console.log(`${pad}  influence ${sid}: ${kind} ${CODE[kind]?.[Number(st.code)] ?? st.code} on candidate ${st.candidateId} by ${st.filer} -> ${named(st.claimHash)}`);
  }
  for (const p of await reg.parentsOf(cid)) await describe(p.candidateId, depth + 1);
  return { c, infl };
}

console.log(`registry ${record.contracts.AgentCoevolutionRegistry.address}, session ${S.sessionId}`);
console.log("\nLineage of the adopted version, with declared influences:");
const { infl } = await describe(BigInt(S.d), 0);

console.log("\nOutcomes and selections for the pilot:");
for (const sid of await reg.selectionsFor(S.sessionId, ethers.id("pilot"))) {
  const st = await reg.statementOf(sid);
  const status = CODE.SELECTION[Number(st.code)];
  const detail = status === "WITHDRAWN" ? `reason ${named(st.claimHash)}` : `criteria ${named(st.claimHash)}, evidence ${named(st.evidenceHash)}`;
  console.log(`  selection ${sid}: ${status} candidate ${st.candidateId}, ${detail}`);
}
const fail = await reg.statementOf(BigInt(S.failure));
const ok = await reg.statementOf(BigInt(S.success));
console.log(`  outcome ${S.failure}: ${CODE.OUTCOME[Number(fail.code)]} on candidate ${fail.candidateId}, objective version ${fail.objectiveVersion}, ${named(fail.claimHash)}`);
console.log(`  outcome ${S.success}: ${CODE.OUTCOME[Number(ok.code)]} on candidate ${ok.candidateId}, objective version ${ok.objectiveVersion}, ${named(ok.claimHash)}`);
const relay = await reg.statementOf(BigInt(S.relay));
console.log(`  relay ${S.relay}: host ${relay.filer} routed statement ${relay.targetStatementId} to ${relay.subject}`);

expect(infl.map(String).includes(S.failure), "D does not declare the failed outcome as an influence");
expect(Number(fail.code) === 2 && String(fail.candidateId) === S.c, "the failed outcome is not a FAILURE on C");
expect(Number(ok.code) === 1 && String(ok.candidateId) === S.d, "the retest is not a SUCCESS on D");
expect(fail.objectiveVersion === ok.objectiveVersion, "the retest ran under a different objective version");
expect(material.outcomeC.value.environment === material.outcomeD.value.environment, "the outcomes name different test environments");
const newParts = (material.noteD?.value.parts || []).filter((p) => p.from === "new");
expect(newParts.length > 0, "D's derivation note marks no part as new");
console.log(failures ? `\n${failures} mismatch(es)` : "\nPath recovered; every on-chain hash matches a published file.");
process.exit(failures ? 1 : 0);
