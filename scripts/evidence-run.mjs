#!/usr/bin/env node
// Agent Coevolution: reference evidence run.
//
// Deploys the reference registry and replays the three acceptance cases plus a blind
// first round on a live network, recording every transaction so that a third party can
// re-read the records and reach the same answers.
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
// Actor keys are derived from the deployer key and never written to disk.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const args = process.argv.slice(2);
const network = args.includes("--network") ? args[args.indexOf("--network") + 1] : "sepolia";
const LOCAL = process.env.LOCAL === "1";

const RPC_URL = process.env.RPC_URL;
const DEPLOYER_KEY = process.env.DEPLOYER_KEY;
if (!RPC_URL || !DEPLOYER_KEY) {
  console.error("RPC_URL and DEPLOYER_KEY are required");
  process.exit(1);
}

const artifactPath = existsSync(join(root, "deployments", "build", "AgentCoevolutionRegistry.json"))
  ? join(root, "deployments", "build", "AgentCoevolutionRegistry.json")
  : join(root, "artifacts", "contracts", "AgentCoevolutionRegistry.sol", "AgentCoevolutionRegistry.json");
const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

const provider = new ethers.JsonRpcProvider(RPC_URL);
// NonceManager keeps sequential sends consistent on providers that cache the pending nonce.
function managed(wallet) {
  const m = new ethers.NonceManager(wallet);
  m.address = wallet.address;
  return m;
}
const deployer = managed(new ethers.Wallet(DEPLOYER_KEY, provider));
const chainId = Number((await provider.getNetwork()).chainId);

const record = { network, chainId, deployer: deployer.address, startedAt: new Date().toISOString(), contracts: {}, actors: {}, sessions: {}, checks: {}, transactions: [] };
const txlog = record.transactions;

const id = (s) => ethers.id(s);
const B32 = ethers.ZeroHash;
const ACTOR_FUND = ethers.parseEther(process.env.ACTOR_FUND || "0.006");

// ---------------------------------------------------------------- helpers
const MIN_ACTOR_BALANCE = ethers.parseEther(process.env.ACTOR_MIN || "0.004");
async function ensureFunded(signer) {
  if (!deployer || signer.address === deployer.address) return;
  const b = await provider.getBalance(signer.address);
  if (b >= MIN_ACTOR_BALANCE) return;
  const tx = await deployer.sendTransaction({ to: signer.address, value: ACTOR_FUND });
  const rc = await tx.wait();
  txlog.push({ label: `top up ${signer.address}`, from: deployer.address, hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
}
async function send(label, signer, fn) {
  await ensureFunded(signer);
  const tx = await fn();
  const rc = await tx.wait();
  txlog.push({ label, from: await signer.getAddress(), hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
  if (rc.status !== 1) throw new Error(`tx failed: ${label} ${rc.hash}`);
  console.log(`  ${label.padEnd(44)} ${rc.hash} (block ${rc.blockNumber}, gas ${rc.gasUsed})`);
  return rc;
}
function eventArg(rc, iface, name, arg) {
  for (const l of rc.logs) {
    try {
      const p = iface.parseLog(l);
      if (p && p.name === name) return p.args[arg];
    } catch {}
  }
  throw new Error(`event ${name} not found`);
}
function deriveActor(label) {
  const k = ethers.keccak256(ethers.concat([ethers.getBytes(DEPLOYER_KEY), ethers.toUtf8Bytes(label)]));
  return managed(new ethers.Wallet(k, provider));
}
async function warpTo(ts) {
  if (LOCAL) {
    const now = (await provider.getBlock("latest")).timestamp;
    if (ts > now) await provider.send("evm_increaseTime", [ts - now + 1]);
    await provider.send("evm_mine", []);
    return;
  }
  for (;;) {
    const now = (await provider.getBlock("latest")).timestamp;
    if (now >= ts) return;
    console.log(`  waiting for timepoint ${ts} (now ${now})`);
    await new Promise((r) => setTimeout(r, 12_000));
  }
}

// ---------------------------------------------------------------- funding
console.log(`network ${network} (chain ${chainId}); deployer ${deployer.address}`);
if (process.env.FAUCET_KEY) {
  const faucet = managed(new ethers.Wallet(process.env.FAUCET_KEY, provider));
  await send("faucet -> deployer", faucet, () => faucet.sendTransaction({ to: deployer.address, value: ethers.parseEther("1") }));
}
let bal = await provider.getBalance(deployer.address);
console.log(`deployer balance ${ethers.formatEther(bal)} ETH`);
if (bal < ethers.parseEther("0.02")) {
  console.error("deployer needs at least 0.02 ETH");
  process.exit(1);
}

const names = ["agentA", "agentB", "reviewer", "selector2", "selector3", "intake", "agentE"];
const actors = Object.fromEntries(names.map((n) => [n, deriveActor(n)]));
const host = deployer; // the human host / creator in the reference configuration
const host2 = actors.selector2; // a different host for the second group in case 3
const strangerProvider = provider; // cell D only reads
for (const n of names) {
  record.actors[n] = actors[n].address;
  const b = await provider.getBalance(actors[n].address);
  if (b < MIN_ACTOR_BALANCE) await send(`fund ${n}`, deployer, () => deployer.sendTransaction({ to: actors[n].address, value: ACTOR_FUND }));
}

// ---------------------------------------------------------------- deploy
const iface = new ethers.Interface(artifact.abi);
let registry;
if (process.env.REGISTRY) {
  registry = new ethers.Contract(process.env.REGISTRY, artifact.abi, deployer);
  console.log(`reusing registry ${process.env.REGISTRY}`);
} else {
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, deployer);
  const c = await factory.deploy();
  const rc = await c.deploymentTransaction().wait();
  txlog.push({ label: "deploy AgentCoevolutionRegistry", from: deployer.address, hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
  registry = new ethers.Contract(await c.getAddress(), artifact.abi, deployer);
  console.log(`registry deployed at ${registry.target} (block ${rc.blockNumber}, gas ${rc.gasUsed})`);
}
record.contracts.AgentCoevolutionRegistry = { address: registry.target, interfaceId: "0xeab0a16a" };
const as = (w) => registry.connect(w);

const ROLE = { HOST: 1, PROPOSE: 2, REVIEW: 4, SELECT: 8, INTAKE: 16, OBJECTIVE: 32, RELAY: 64 };
const D = { SEED: 0, REVISION: 1, RECOMBINATION: 2, IMPORT: 3 };
const SEV = { MATERIAL: 1, MINOR: 2, SUGGESTION: 3 };
const RESP = { ADOPTED: 1, PARTIAL: 2, REJECTED: 3, DEFERRED: 4 };
const REV = { CLOSED: 1, OPEN: 2, UNDETERMINABLE: 3, CARRIED: 4 };
const SEL = { SELECTED: 1, CONDITIONAL: 2, DEFERRED: 3, NOT_SELECTED: 4 };
const OUT = { SUCCESS: 1, FAILURE: 2, INCONCLUSIVE: 3 };
const STATE = { CONVERGED: 1, NO_CONVERGENCE: 2, ABORTED: 3 };
const CHECK = ["UNDETERMINABLE", "SATISFIED", "UNSATISFIED", "NOT_APPLICABLE"];
const OBJ = ["NOT_APPLICABLE", "OPEN", "CLOSED", "CARRIED", "UNDETERMINED"];
const PURPOSE = { pilot: id("pilot"), production: id("production") };

function config(overrides = {}) {
  return {
    charterHash: id("charter: two agents, one human host, cross-review in rounds 1-2"),
    objectiveHash: id("objective v1: a node manual an external operator can follow on a fresh machine"),
    intakeMode: 1, // ONCHAIN
    carryMode: 1, // EXPLICIT
    maxRounds: 4,
    intakeWindow: 0,
    openProposals: false,
    openFeedback: false,
    authorMaySelect: false,
    blindFirstRound: false,
    commitDeadline: 0,
    revealDeadline: 0,
    ...overrides,
  };
}

async function openSession(label, cfg, hostWallet = host) {
  const rc = await send(`${label}: openSession`, hostWallet, () => as(hostWallet).openSession(cfg));
  const sid = eventArg(rc, iface, "SessionOpened", "sessionId");
  await send(`${label}: grant agentA PROPOSE`, hostWallet, () => as(hostWallet).grantRoles(sid, actors.agentA.address, ROLE.PROPOSE));
  await send(`${label}: grant agentB PROPOSE`, hostWallet, () => as(hostWallet).grantRoles(sid, actors.agentB.address, ROLE.PROPOSE));
  await send(`${label}: grant reviewer REVIEW|SELECT`, hostWallet, () => as(hostWallet).grantRoles(sid, actors.reviewer.address, ROLE.REVIEW | ROLE.SELECT));
  await send(`${label}: grant selector2 SELECT`, hostWallet, () => as(hostWallet).grantRoles(sid, actors.selector2.address, ROLE.SELECT));
  await send(`${label}: grant selector3 SELECT`, hostWallet, () => as(hostWallet).grantRoles(sid, actors.selector3.address, ROLE.SELECT));
  return sid;
}
async function submit(label, w, sid, content, note, derivation, parents, influences) {
  const rc = await send(label, w, () => as(w).submitCandidate(sid, id(content), note ? id(note) : B32, derivation, parents, influences));
  return eventArg(rc, iface, "CandidateSubmitted", "candidateId");
}
async function stmt(label, w, fn) {
  const rc = await send(label, w, fn);
  return eventArg(rc, iface, "StatementFiled", "statementId");
}
const P = (sid, cid) => ({ sessionId: sid, candidateId: cid, contentHash: B32 });

// ---------------------------------------------------------------- case 1
async function groupUpToObjection(label, sid) {
  const a0 = await submit(`${label}: A0 seed`, actors.agentA, sid, `${label} A0 node manual`, "", D.SEED, [], []);
  const b0 = await submit(`${label}: B0 seed`, actors.agentB, sid, `${label} B0 node manual with failure recovery`, "", D.SEED, [], []);
  await send(`${label}: advanceRound`, host, () => as(host).advanceRound(sid));
  const c = await submit(`${label}: C recombination`, actors.agentA, sid, `${label} C merged manual`, "constraints from A0, recovery steps from B0", D.RECOMBINATION, [P(sid, a0), P(sid, b0)], []);
  const fb = await stmt(`${label}: material objection on C`, actors.reviewer, () =>
    as(actors.reviewer).fileFeedback(sid, c, SEV.MATERIAL, id("after resume from interruption, does the report mark unfinished actions as finished?"), B32));
  await send(`${label}: closeIntake A0`, host, () => as(host).closeIntake(sid, a0));
  await send(`${label}: closeIntake B0`, host, () => as(host).closeIntake(sid, b0));
  return { a0, b0, c, fb };
}

console.log("\nCase 1, group 1: fixed, rerun, reviewed");
const s1 = await openSession("S1", config());
const g1 = await groupUpToObjection("S1", s1);
const g1resp = await stmt("S1: author responds ADOPTED", actors.agentA, () => as(actors.agentA).respond(s1, g1.fb, RESP.ADOPTED, id("fixed resume reporting"), B32));
const g1c2 = await submit("S1: C2 revision (influence: objection)", actors.agentA, s1, "S1 C2 merged manual, resume fixed", "resume path rewritten", D.REVISION, [P(s1, g1.c)], [g1.fb]);
const g1run = await stmt("S1: outcome: rerun under interruption passes", actors.agentA, () => as(actors.agentA).reportOutcome(s1, g1c2, 0, OUT.SUCCESS, id("rerun under interruption: pass"), id("run log")));
const g1rev = await stmt("S1: reviewer closes objection on C2", actors.reviewer, () => as(actors.reviewer).review(s1, g1c2, g1.fb, REV.CLOSED, id("verified on C2"), ethers.zeroPadValue(ethers.toBeHex(g1run), 32)));
await send("S1: closeIntake C", host, () => as(host).closeIntake(s1, g1.c));
await send("S1: closeIntake C2", host, () => as(host).closeIntake(s1, g1c2));
const g1sel = [];
for (const w of [actors.reviewer, actors.selector2, actors.selector3]) {
  g1sel.push(await stmt(`S1: select C2 for pilot`, w, () => as(w).select(s1, g1c2, PURPOSE.pilot, SEL.SELECTED, id("criteria: pilot"), id("evidence"), B32)));
}
await send("S1: closeSession CONVERGED", host, () => as(host).closeSession(s1, STATE.CONVERGED, id("C2 selected for pilot")));
record.sessions.S1 = { sessionId: s1.toString(), ...Object.fromEntries(Object.entries(g1).map(([k, v]) => [k, v.toString()])), response: g1resp.toString(), c2: g1c2.toString(), outcome: g1run.toString(), review: g1rev.toString(), selections: g1sel.map(String) };

console.log("\nCase 1, group 2: deferred, approved anyway");
const s2 = await openSession("S2", config());
const g2 = await groupUpToObjection("S2", s2);
const g2resp = await stmt("S2: author responds DEFERRED", actors.agentA, () => as(actors.agentA).respond(s2, g2.fb, RESP.DEFERRED, id("next round"), B32));
await send("S2: closeIntake C", host, () => as(host).closeIntake(s2, g2.c));
const g2sel = [];
for (const w of [actors.reviewer, actors.selector2, actors.selector3]) {
  g2sel.push(await stmt(`S2: select C for pilot`, w, () => as(w).select(s2, g2.c, PURPOSE.pilot, SEL.SELECTED, id("criteria: pilot"), id("evidence"), B32)));
}
await send("S2: closeSession CONVERGED", host, () => as(host).closeSession(s2, STATE.CONVERGED, id("C selected for pilot with an open objection")));
record.sessions.S2 = { sessionId: s2.toString(), ...Object.fromEntries(Object.entries(g2).map(([k, v]) => [k, v.toString()])), response: g2resp.toString(), selections: g2sel.map(String) };

// ---------------------------------------------------------------- case 2
console.log("\nCase 2: one result, two purposes");
const s3 = await openSession("S3", config());
const c3 = await submit("S3: C seed", actors.agentA, s3, "S3 C manual", "", D.SEED, [], []);
await send("S3: closeIntake C", host, () => as(host).closeIntake(s3, c3));
const pilotSel = await stmt("S3: select C for pilot", actors.reviewer, () => as(actors.reviewer).select(s3, c3, PURPOSE.pilot, SEL.SELECTED, id("criteria: pilot"), id("evidence"), B32));
const condHash = id("production requires a fresh-machine run by an external operator");
const prodCond = await stmt("S3: select C for production CONDITIONAL", actors.reviewer, () => as(actors.reviewer).select(s3, c3, PURPOSE.production, SEL.CONDITIONAL, id("criteria: production"), id("evidence"), condHash));
const objRc = await send("S3: setObjective v2", host, () => as(host).setObjective(s3, id("objective v2: an unaided stranger operator must finish"), id("raised after the pilot")));
const objV2 = eventArg(objRc, iface, "ObjectiveChanged", "version");
const run3 = await stmt("S3: outcome: fresh machine run passes", actors.agentE, () => as(actors.agentE).reportOutcome(s3, c3, prodCond, OUT.SUCCESS, id("fresh machine: pass"), id("log")));
const prodSel = await stmt("S3: select C for production SELECTED", actors.reviewer, () => as(actors.reviewer).select(s3, c3, PURPOSE.production, SEL.SELECTED, id("criteria: production v2"), ethers.zeroPadValue(ethers.toBeHex(run3), 32), B32));
await send("S3: closeSession CONVERGED", host, () => as(host).closeSession(s3, STATE.CONVERGED, id("C in production")));
record.sessions.S3 = { sessionId: s3.toString(), c: c3.toString(), pilotSelection: pilotSel.toString(), productionConditional: prodCond.toString(), objectiveV2: objV2.toString(), outcome: run3.toString(), productionSelected: prodSel.toString() };

// ---------------------------------------------------------------- case 3
console.log("\nCase 3: a set-aside branch produces a new solution");
const s4 = await openSession("S4", config());
const a0 = await submit("S4: A0 seed", actors.agentA, s4, "S4 A0 constraints-first design", "", D.SEED, [], []);
const b0 = await submit("S4: B0 seed", actors.agentB, s4, "S4 B0 local method", "", D.SEED, [], []);
await send("S4: advanceRound", host, () => as(host).advanceRound(s4));
const a1 = await submit("S4: A1 revision", actors.agentA, s4, "S4 A1", "tightened constraints", D.REVISION, [P(s4, a0)], []);
const b1 = await submit("S4: B1 revision", actors.agentB, s4, "S4 B1", "faster local method", D.REVISION, [P(s4, b0)], []);
const fbB1 = await stmt("S4: objection on B1 (gas cap)", actors.agentA, () => as(actors.agentA).fileFeedback(s4, b1, SEV.MATERIAL, id("B1 ignores the gas cap constraint"), B32));
const selA1 = await stmt("S4: select A1 for pilot", actors.reviewer, () => as(actors.reviewer).select(s4, a1, PURPOSE.pilot, SEL.SELECTED, id("criteria"), id("evidence"), B32));
const setAsideB1 = await stmt("S4: B1 NOT_SELECTED (kept)", actors.reviewer, () => as(actors.reviewer).select(s4, b1, PURPOSE.pilot, SEL.NOT_SELECTED, id("criteria"), id("evidence: gas cap"), B32));
await send("S4: closeSession CONVERGED", host, () => as(host).closeSession(s4, STATE.CONVERGED, id("A1 selected, B1 kept")));

const s5rc = await send("S5: openSession (host2)", host2, () => as(host2).openSession(config({ objectiveHash: id("objective: same problem under the new gas schedule") })));
const s5 = eventArg(s5rc, iface, "SessionOpened", "sessionId");
await send("S5: grant agentE PROPOSE", host2, () => as(host2).grantRoles(s5, actors.agentE.address, ROLE.PROPOSE));
const fact5 = await stmt("S5: fact: new gas schedule measured", host2, () => as(host2).addFact(s5, id("fact: new gas schedule measured on the target chain"), id("measurements")));
const bImp = await submit("S5: import B1 from S4", actors.agentE, s5, "S5 B1 as imported", "taken over from session S4", D.IMPORT, [P(s4, b1)], [fact5]);
const aImp = await submit("S5: import A1 from S4", actors.agentE, s5, "S5 A1 constraints as imported", "", D.IMPORT, [P(s4, a1)], []);
const d5 = await submit("S5: D recombination", actors.agentE, s5, "S5 D", "method from B1, constraints from A1", D.RECOMBINATION, [P(s5, bImp), P(s5, aImp)], [fact5, fbB1]);
record.sessions.S4 = { sessionId: s4.toString(), a0: a0.toString(), b0: b0.toString(), a1: a1.toString(), b1: b1.toString(), objectionOnB1: fbB1.toString(), selectA1: selA1.toString(), setAsideB1: setAsideB1.toString() };
record.sessions.S5 = { sessionId: s5.toString(), host: host2.address, fact: fact5.toString(), importB1: bImp.toString(), importA1: aImp.toString(), d: d5.toString() };

// ---------------------------------------------------------------- blind first round
console.log("\nBlind first round profile");
const now = (await provider.getBlock("latest")).timestamp;
const commitDeadline = now + (LOCAL ? 120 : 150);
const revealDeadline = commitDeadline + (LOCAL ? 120 : 240);
const s6 = await openSession("S6", config({ blindFirstRound: true, commitDeadline, revealDeadline }));
const seedA = { content: id("S6 A0 blind draft"), salt: ethers.hexlify(ethers.randomBytes(32)) };
const seedB = { content: id("S6 B0 blind draft"), salt: ethers.hexlify(ethers.randomBytes(32)) };
const coder = ethers.AbiCoder.defaultAbiCoder();
const commit = (w, s) => ethers.keccak256(coder.encode(["uint256", "address", "bytes32", "bytes32"], [s6, w.address, s.content, s.salt]));
await send("S6: agentA commitSeed", actors.agentA, () => as(actors.agentA).commitSeed(s6, commit(actors.agentA, seedA)));
await send("S6: agentB commitSeed", actors.agentB, () => as(actors.agentB).commitSeed(s6, commit(actors.agentB, seedB)));
await warpTo(commitDeadline);
const a6rc = await send("S6: agentA revealSeed", actors.agentA, () => as(actors.agentA).revealSeed(s6, seedA.content, seedA.salt, B32));
const b6rc = await send("S6: agentB revealSeed", actors.agentB, () => as(actors.agentB).revealSeed(s6, seedB.content, seedB.salt, B32));
await send("S6: advanceRound (all revealed)", host, () => as(host).advanceRound(s6));
record.sessions.S6 = {
  sessionId: s6.toString(), commitDeadline, revealDeadline,
  a0: eventArg(a6rc, iface, "CandidateSubmitted", "candidateId").toString(),
  b0: eventArg(b6rc, iface, "CandidateSubmitted", "candidateId").toString(),
  commitments: { agentA: commit(actors.agentA, seedA), agentB: commit(actors.agentB, seedB) },
  salts: { agentA: seedA.salt, agentB: seedB.salt },
};

// ---------------------------------------------------------------- cell D reads
console.log("\nCell D (never took part) reads the records");
const ro = new ethers.Contract(registry.target, artifact.abi, strangerProvider);
async function check(label, cid) {
  const [r, open] = await ro.reviewClosureCheck(cid);
  const out = { candidateId: cid.toString(), result: CHECK[Number(r)], openObjections: open.toString() };
  console.log(`  ${label.padEnd(44)} ${out.result} (open ${out.openObjections})`);
  return out;
}
record.checks.case1_group1_C2 = await check("S1 C2 reviewClosureCheck", g1c2);
record.checks.case1_group1_C = await check("S1 C (parent) reviewClosureCheck", g1.c);
record.checks.case1_group2_C = await check("S2 C reviewClosureCheck", g2.c);
record.checks.case3_D = await check("S5 D reviewClosureCheck", d5);
record.checks.case1_group1_objectionOnC2 = OBJ[Number(await ro.objectionStatus(g1c2, g1.fb))];
record.checks.case1_group2_objectionOnC = OBJ[Number(await ro.objectionStatus(g2.c, g2.fb))];
record.checks.case3_objectionOnD = OBJ[Number(await ro.objectionStatus(d5, fbB1))];
record.checks.case3_objectionOnB1 = OBJ[Number(await ro.objectionStatus(b1, fbB1))];
const dParents = await ro.parentsOf(d5);
record.checks.case3_D_parents = dParents.map((p) => ({ sessionId: p.sessionId.toString(), candidateId: p.candidateId.toString(), contentHash: p.contentHash }));
const bImpParents = await ro.parentsOf(bImp);
record.checks.case3_importB1_origin = { sessionId: bImpParents[0].sessionId.toString(), candidateId: bImpParents[0].candidateId.toString(), contentHash: bImpParents[0].contentHash, expectedContentHash: id("S4 B1") };
record.checks.case3_D_influences = (await ro.influencesOf(d5)).map(String);
record.checks.case3_D_generation = (await ro.candidateOf(d5)).generation.toString();
record.checks.case2_pilot = (await ro.selectionsFor(s3, PURPOSE.pilot)).map(String);
record.checks.case2_production = [];
for (const sid of await ro.selectionsFor(s3, PURPOSE.production)) {
  const st = await ro.statementOf(sid);
  record.checks.case2_production.push({ selectionId: sid.toString(), status: ["", "SELECTED", "CONDITIONAL", "DEFERRED", "NOT_SELECTED", "WITHDRAWN"][Number(st.code)], objectiveVersion: st.objectiveVersion.toString(), conditionsHash: st.auxHash });
}
record.checks.blind_round = (await ro.sessionOf(s6)).round.toString();
console.log(`  case 2 production selections: ${JSON.stringify(record.checks.case2_production)}`);
console.log(`  case 3 D parents: ${JSON.stringify(record.checks.case3_D_parents)}`);

// ---------------------------------------------------------------- write
record.finishedAt = new Date().toISOString();
record.deployerBalanceAfter = ethers.formatEther(await provider.getBalance(deployer.address));
const blocks = txlog.map((t) => t.block);
record.blockRange = [Math.min(...blocks), Math.max(...blocks)];
record.transactionCount = txlog.length;
mkdirSync(join(root, "deployments"), { recursive: true });
writeFileSync(join(root, "deployments", `${network}.json`), JSON.stringify({ ...record, transactions: undefined }, null, 2) + "\n");
writeFileSync(join(root, "deployments", `${network}.transactions.json`), JSON.stringify(txlog, null, 2) + "\n");
console.log(`\n${txlog.length} transactions, blocks ${record.blockRange[0]}-${record.blockRange[1]}; records written to deployments/${network}.json`);
