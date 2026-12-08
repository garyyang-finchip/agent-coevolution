// Agent Coevolution: reference evidence run, environment-independent core.
//
// Deploys the reference registry (four modules and the router) and replays the four
// acceptance cases, a blind first round and an objection's round trip through another
// session, then reads the records back as a party with no role. Runs unchanged in Node (scripts/evidence-run.mjs) and in a browser page; it
// uses only the ethers object it is given and returns the records instead of writing them.
//
// runEvidence({ ethers, provider, deployerKey, artifacts, case4Template, network, local,
//               faucetKey, registry, actorFund, actorMin, log }) -> { record, transactions }
//
//   artifacts: { abi, SessionModule, CandidateModule, StatementModule, ViewModule,
//                AgentCoevolutionRegistry } with { abi, bytecode } per contract and `abi`
//                the client ABI (interface, router functions and errors).
//   case4Template: examples/case-4-failure-to-new-element/material-template.json. Case 4
//                runs on published material: every envelope is filled with the run's
//                addresses and identifiers, hashed as keccak256 of its RFC 8785 (JCS)
//                serialization, and returned in record.case4.material.
//
// Fees: max priority fee is the node's suggestion with a floor of 0.01 gwei; gas limits
// are live estimates plus 20 percent, capped below 2^24 per transaction.

export async function runEvidence(opts) {
const { ethers, provider, deployerKey, artifacts } = opts;
if (!opts.case4Template || !opts.case4Template.envelopes) throw new Error("case4Template is required");
const network = opts.network || "sepolia";
const LOCAL = !!opts.local;
const log = opts.log || ((...a) => console.log(...a));
const TX_GAS_CAP = 16_777_216n;

// live fee data and estimates with a margin
const baseEstimate = provider.estimateGas.bind(provider);
provider.estimateGas = async (tx) => {
  const g = ((await baseEstimate(tx)) * 12n) / 10n;
  return g < TX_GAS_CAP - 1n ? g : TX_GAS_CAP - 1n;
};
provider.getFeeData = async () => {
  const block = await provider.getBlock("latest");
  let tip = 10_000_000n;
  try { const s = BigInt(await provider.send("eth_maxPriorityFeePerGas", [])); if (s > tip) tip = s; } catch {}
  const base = block.baseFeePerGas ?? 0n;
  return new ethers.FeeData(null, base * 2n + tip, tip);
};

// NonceManager keeps sequential sends consistent on providers that cache the pending nonce.
function managed(wallet) {
  const m = new ethers.NonceManager(wallet);
  m.address = wallet.address;
  return m;
}
const deployer = managed(new ethers.Wallet(deployerKey, provider));
const chainId = Number((await provider.getNetwork()).chainId);

const record = { network, chainId, deployer: deployer.address, startedAt: new Date().toISOString(), contracts: {}, actors: {}, sessions: {}, checks: {} };
const txlog = [];

const id = (s) => ethers.id(s);
const B32 = ethers.ZeroHash;
const ACTOR_FUND = ethers.parseEther(opts.actorFund || "0.006");

// ---------------------------------------------------------------- helpers
const MIN_ACTOR_BALANCE = ethers.parseEther(opts.actorMin || "0.004");
async function ensureFunded(signer) {
  if (!deployer || signer.address === deployer.address) return;
  const b = await provider.getBalance(signer.address);
  if (b >= MIN_ACTOR_BALANCE) return;
  const tx = await deployer.sendTransaction({ to: signer.address, value: ACTOR_FUND });
  const rc = await tx.wait();
  txlog.push({ label: `top up ${signer.address}`, from: deployer.address, hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
}
// Public RPC endpoints balance requests over several nodes, and a node one block behind can
// reject a gas estimate whose preconditions were mined a block earlier. Such a failure sends
// nothing; reset the signer's nonce counter, wait for the next block and try again.
async function nextBlock() {
  if (LOCAL) return provider.send("evm_mine", []);
  const start = await provider.getBlockNumber();
  while ((await provider.getBlockNumber()) <= start) await new Promise((r) => setTimeout(r, 4000));
}
async function send(label, signer, fn) {
  await ensureFunded(signer);
  let tx;
  for (let attempt = 1; ; attempt++) {
    try {
      tx = await fn();
      break;
    } catch (e) {
      const estimateFailure = e && e.code === "CALL_EXCEPTION" && e.action === "estimateGas";
      if (!estimateFailure || attempt >= 4) throw e;
      log(`  ${label}: gas estimate rejected (attempt ${attempt}), retrying after the next block`);
      if (typeof signer.reset === "function") signer.reset();
      await nextBlock();
    }
  }
  const rc = await tx.wait();
  txlog.push({ label, from: await signer.getAddress(), hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
  if (rc.status !== 1) throw new Error(`tx failed: ${label} ${rc.hash}`);
  log(`  ${label.padEnd(44)} ${rc.hash} (block ${rc.blockNumber}, gas ${rc.gasUsed})`);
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
  const k = ethers.keccak256(ethers.concat([ethers.getBytes(deployerKey), ethers.toUtf8Bytes(label)]));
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
    log(`  waiting for timepoint ${ts} (now ${now})`);
    await new Promise((r) => setTimeout(r, 12_000));
  }
}

// ---------------------------------------------------------------- funding
log(`network ${network} (chain ${chainId}); deployer ${deployer.address}`);
if (opts.faucetKey) {
  const faucet = managed(new ethers.Wallet(opts.faucetKey, provider));
  await send("faucet -> deployer", faucet, () => faucet.sendTransaction({ to: deployer.address, value: ethers.parseEther("1") }));
}
let bal = await provider.getBalance(deployer.address);
log(`deployer balance ${ethers.formatEther(bal)} ETH`);
if (bal < ethers.parseEther("0.02")) throw new Error("deployer needs at least 0.02 ETH");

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
const iface = new ethers.Interface(artifacts.abi);
let registry;
async function deploy(name, args = []) {
  const a = artifacts[name];
  const factory = new ethers.ContractFactory(a.abi, a.bytecode, deployer);
  const c = await factory.deploy(...args);
  const rc = await c.deploymentTransaction().wait();
  txlog.push({ label: `deploy ${name}`, from: deployer.address, hash: rc.hash, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), status: rc.status });
  const address = await c.getAddress();
  log(`${name} deployed at ${address} (block ${rc.blockNumber}, gas ${rc.gasUsed})`);
  record.contracts[name] = { address, block: rc.blockNumber, gasUsed: rc.gasUsed.toString(), tx: rc.hash };
  return address;
}
if (opts.registry) {
  registry = new ethers.Contract(opts.registry, artifacts.abi, deployer);
  log(`reusing registry ${opts.registry}`);
  record.contracts.AgentCoevolutionRegistry = { address: opts.registry };
} else {
  const modules = [];
  for (const m of ["SessionModule", "CandidateModule", "StatementModule", "ViewModule"]) modules.push(await deploy(m));
  registry = new ethers.Contract(await deploy("AgentCoevolutionRegistry", modules), artifacts.abi, deployer);
}
record.contracts.AgentCoevolutionRegistry.interfaceId = "0x60892142";
record.contracts.AgentCoevolutionRegistry.supportsInterface = await registry.supportsInterface("0x60892142");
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

// Every session sets a minimum intake period; closeIntake waits for it.
const MIN_INTAKE = 60;
async function closeIntakeOf(label, sid, cid) {
  let submittedAt = 0;
  for (let i = 0; i < 6 && submittedAt === 0; i++) {
    try { submittedAt = Number((await registry.candidateOf(cid)).submittedAt); } catch { submittedAt = 0; }
    if (submittedAt === 0) await nextBlock(); // a lagging node may not see the candidate yet
  }
  if (submittedAt === 0) throw new Error(`candidate ${cid} not visible`);
  await warpTo(submittedAt + MIN_INTAKE);
  return send(label, host, () => as(host).closeIntake(sid, cid));
}

function config(overrides = {}) {
  return {
    charterHash: id("charter: two agents, one human host, cross-review in rounds 1-2"),
    objectiveHash: id("objective v1: a node manual an external operator can follow on a fresh machine"),
    intakeMode: 1, // ONCHAIN
    carryMode: 1, // EXPLICIT
    maxRounds: 4,
    intakeWindow: 0,
    minIntake: MIN_INTAKE,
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

// RFC 8785 canonical JSON for the material used here (strings, integers, arrays, objects).
function jcs(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(jcs).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + jcs(v[k])).join(",") + "}";
}
const materialHash = (v) => ethers.keccak256(ethers.toUtf8Bytes(jcs(v)));
// Replaces {name} placeholders: a string that is exactly one placeholder for a number becomes
// that number; other placeholders are replaced inside the string.
function fill(v, map) {
  if (typeof v === "string") {
    const whole = v.match(/^\{(\w+)\}$/);
    if (whole && typeof map[whole[1]] === "number") return map[whole[1]];
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in map ? String(map[k]) : m));
  }
  if (Array.isArray(v)) return v.map((x) => fill(x, map));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, map)]));
  return v;
}
const bytes32Of = (n) => ethers.zeroPadValue(ethers.toBeHex(n), 32);

// ---------------------------------------------------------------- case 1
async function groupUpToObjection(label, sid) {
  const a0 = await submit(`${label}: A0 seed`, actors.agentA, sid, `${label} A0 node manual`, "", D.SEED, [], []);
  const b0 = await submit(`${label}: B0 seed`, actors.agentB, sid, `${label} B0 node manual with failure recovery`, "", D.SEED, [], []);
  await send(`${label}: advanceRound`, host, () => as(host).advanceRound(sid));
  const c = await submit(`${label}: C recombination`, actors.agentA, sid, `${label} C merged manual`, "constraints from A0, recovery steps from B0", D.RECOMBINATION, [P(sid, a0), P(sid, b0)], []);
  const fb = await stmt(`${label}: material objection on C`, actors.reviewer, () =>
    as(actors.reviewer).fileFeedback(sid, c, SEV.MATERIAL, id("after resume from interruption, does the report mark unfinished actions as finished?"), B32));
  await closeIntakeOf(`${label}: closeIntake A0`, sid, a0);
  await closeIntakeOf(`${label}: closeIntake B0`, sid, b0);
  return { a0, b0, c, fb };
}

log("\nCase 1, group 1: fixed, rerun, reviewed");
const s1 = await openSession("S1", config());
const g1 = await groupUpToObjection("S1", s1);
const g1resp = await stmt("S1: author responds ADOPTED", actors.agentA, () => as(actors.agentA).respond(s1, g1.fb, RESP.ADOPTED, id("fixed resume reporting"), B32));
const g1c2 = await submit("S1: C2 revision (influence: objection)", actors.agentA, s1, "S1 C2 merged manual, resume fixed", "resume path rewritten", D.REVISION, [P(s1, g1.c)], [g1.fb]);
const g1run = await stmt("S1: outcome: rerun under interruption passes", actors.agentA, () => as(actors.agentA).reportOutcome(s1, g1c2, 0, OUT.SUCCESS, id("rerun under interruption: pass"), id("run log")));
const g1rev = await stmt("S1: reviewer closes objection on C2", actors.reviewer, () => as(actors.reviewer).review(s1, g1c2, g1.fb, REV.CLOSED, id("verified on C2"), ethers.zeroPadValue(ethers.toBeHex(g1run), 32)));
await closeIntakeOf("S1: closeIntake C", s1, g1.c);
const closeC2rc = await closeIntakeOf("S1: closeIntake C2", s1, g1c2);
const closeC2 = eventArg(closeC2rc, iface, "IntakeClosed", "statementId");
const g1sel = [];
for (const w of [actors.reviewer, actors.selector2, actors.selector3]) {
  g1sel.push(await stmt(`S1: select C2 for pilot`, w, () => as(w).select(s1, g1c2, PURPOSE.pilot, SEL.SELECTED, id("criteria: pilot"), id("evidence"), B32)));
}
await send("S1: closeSession CONVERGED", host, () => as(host).closeSession(s1, STATE.CONVERGED, id("C2 selected for pilot")));
record.sessions.S1 = { sessionId: s1.toString(), ...Object.fromEntries(Object.entries(g1).map(([k, v]) => [k, v.toString()])), response: g1resp.toString(), c2: g1c2.toString(), outcome: g1run.toString(), review: g1rev.toString(), selections: g1sel.map(String) };

log("\nCase 1, group 2: deferred, approved anyway");
const s2 = await openSession("S2", config());
const g2 = await groupUpToObjection("S2", s2);
const g2resp = await stmt("S2: author responds DEFERRED", actors.agentA, () => as(actors.agentA).respond(s2, g2.fb, RESP.DEFERRED, id("next round"), B32));
await closeIntakeOf("S2: closeIntake C", s2, g2.c);
const g2sel = [];
for (const w of [actors.reviewer, actors.selector2, actors.selector3]) {
  g2sel.push(await stmt(`S2: select C for pilot`, w, () => as(w).select(s2, g2.c, PURPOSE.pilot, SEL.SELECTED, id("criteria: pilot"), id("evidence"), B32)));
}
await send("S2: closeSession CONVERGED", host, () => as(host).closeSession(s2, STATE.CONVERGED, id("C selected for pilot with an open objection")));
record.sessions.S2 = { sessionId: s2.toString(), ...Object.fromEntries(Object.entries(g2).map(([k, v]) => [k, v.toString()])), response: g2resp.toString(), selections: g2sel.map(String) };

// ---------------------------------------------------------------- case 2
log("\nCase 2: one result, two purposes");
const s3 = await openSession("S3", config());
const c3 = await submit("S3: C seed", actors.agentA, s3, "S3 C manual", "", D.SEED, [], []);
await closeIntakeOf("S3: closeIntake C", s3, c3);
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
log("\nCase 3: a set-aside branch produces a new solution");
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

// ---------------------------------------------------------------- case 4
log("\nCase 4: an execution failure prompts a new element, retested");
const T = opts.case4Template.envelopes;
const map4 = { host: host.address, agentA: actors.agentA.address, agentB: actors.agentB.address, reviewer: actors.reviewer.address };
const m4 = {};
const put = (name) => { m4[name] = fill(T[name], map4); return materialHash(m4[name]); };
const s6rc = await send("S6: openSession", host, () => as(host).openSession(config({ charterHash: put("charter"), objectiveHash: put("objective") })));
const s6 = eventArg(s6rc, iface, "SessionOpened", "sessionId");
await send("S6: grant agentA PROPOSE", host, () => as(host).grantRoles(s6, actors.agentA.address, ROLE.PROPOSE));
await send("S6: grant agentB PROPOSE", host, () => as(host).grantRoles(s6, actors.agentB.address, ROLE.PROPOSE));
await send("S6: grant reviewer REVIEW|SELECT", host, () => as(host).grantRoles(s6, actors.reviewer.address, ROLE.REVIEW | ROLE.SELECT));
const sub4 = async (label, w, content, note, derivation, parents, influences) => {
  const rc = await send(label, w, () => as(w).submitCandidate(s6, content, note, derivation, parents, influences));
  return eventArg(rc, iface, "CandidateSubmitted", "candidateId");
};
const a04 = await sub4("S6: A0 seed (recovery procedure)", actors.agentA, put("a0"), B32, D.SEED, [], []);
const b04 = await sub4("S6: B0 seed (per-step checklist)", actors.agentB, put("b0"), B32, D.SEED, [], []);
await send("S6: advanceRound", host, () => as(host).advanceRound(s6));
map4.A0 = `${s6}:${a04}`;
map4.B0 = `${s6}:${b04}`;
const c4 = await sub4("S6: C recombination (generation 1)", actors.agentA, put("c"), put("noteC"), D.RECOMBINATION, [P(s6, a04), P(s6, b04)], []);
map4.C = `${s6}:${c4}`;
const selC4 = await stmt("S6: select C for a pilot run", actors.reviewer, () => as(actors.reviewer).select(s6, c4, PURPOSE.pilot, SEL.SELECTED, put("selectionC"), B32, B32));
const fail4 = await stmt("S6: outcome FAILURE on C (pilot run)", actors.agentE, () => as(actors.agentE).reportOutcome(s6, c4, selC4, OUT.FAILURE, put("outcomeC"), B32));
const wd4 = await stmt("S6: withdraw C's pilot selection", actors.reviewer, () => as(actors.reviewer).withdrawSelection(s6, selC4, bytes32Of(fail4)));
const relay4 = await stmt("S6: host relays the failure to agentA", host, () => as(host).relay(s6, fail4, c4, actors.agentA.address, B32));
const sug4 = await stmt("S6: host proposes a new element (suggestion)", host, () => as(host).fileFeedback(s6, c4, SEV.SUGGESTION, put("suggestion"), B32));
const resp4 = await stmt("S6: agentA responds ADOPTED", actors.agentA, () => as(actors.agentA).respond(s6, sug4, RESP.ADOPTED, B32, B32));
map4.failure = Number(fail4);
map4.suggestion = Number(sug4);
const d4 = await sub4("S6: D revision with the new element (gen 2)", actors.agentA, put("d"), put("noteD"), D.REVISION, [P(s6, c4)], [fail4, sug4]);
const ok4 = await stmt("S6: outcome SUCCESS on D (same test)", actors.agentE, () => as(actors.agentE).reportOutcome(s6, d4, 0, OUT.SUCCESS, put("outcomeD"), B32));
const selD4 = await stmt("S6: select D for the pilot", actors.reviewer, () => as(actors.reviewer).select(s6, d4, PURPOSE.pilot, SEL.SELECTED, put("selectionD"), bytes32Of(ok4), B32));
await send("S6: closeSession CONVERGED", host, () => as(host).closeSession(s6, STATE.CONVERGED, id("D adopted for the pilot")));
record.sessions.S6 = {
  sessionId: s6.toString(), a0: a04.toString(), b0: b04.toString(), c: c4.toString(), selectionC: selC4.toString(), failure: fail4.toString(),
  withdrawal: wd4.toString(), relay: relay4.toString(), suggestion: sug4.toString(), response: resp4.toString(), d: d4.toString(),
  success: ok4.toString(), selectionD: selD4.toString(),
};
record.case4 = { kind: "protocol sample (material written in advance and replayed)", hashing: "keccak256-jcs", hashes: Object.fromEntries(Object.entries(m4).map(([k, v]) => [k, materialHash(v)])), material: m4 };

// ---------------------------------------------------------------- blind first round
log("\nBlind first round profile");
const now = (await provider.getBlock("latest")).timestamp;
const commitDeadline = now + (LOCAL ? 120 : 600);
const revealDeadline = commitDeadline + (LOCAL ? 120 : 600);
const s7 = await openSession("S7", config({ blindFirstRound: true, commitDeadline, revealDeadline }));
const seedA = { content: id("S7 A0 blind draft"), salt: ethers.hexlify(ethers.randomBytes(32)) };
const seedB = { content: id("S7 B0 blind draft"), salt: ethers.hexlify(ethers.randomBytes(32)) };
const coder = ethers.AbiCoder.defaultAbiCoder();
const commit = (w, s) => ethers.keccak256(coder.encode(["uint256", "address", "bytes32", "bytes32"], [s7, w.address, s.content, s.salt]));
await send("S7: agentA commitSeed", actors.agentA, () => as(actors.agentA).commitSeed(s7, commit(actors.agentA, seedA)));
await send("S7: agentB commitSeed", actors.agentB, () => as(actors.agentB).commitSeed(s7, commit(actors.agentB, seedB)));
await warpTo(commitDeadline);
const a6rc = await send("S7: agentA revealSeed", actors.agentA, () => as(actors.agentA).revealSeed(s7, seedA.content, seedA.salt, B32));
const b6rc = await send("S7: agentB revealSeed", actors.agentB, () => as(actors.agentB).revealSeed(s7, seedB.content, seedB.salt, B32));
await send("S7: advanceRound (all revealed)", host, () => as(host).advanceRound(s7));
record.sessions.S7 = {
  sessionId: s7.toString(), commitDeadline, revealDeadline,
  a0: eventArg(a6rc, iface, "CandidateSubmitted", "candidateId").toString(),
  b0: eventArg(b6rc, iface, "CandidateSubmitted", "candidateId").toString(),
  commitments: { agentA: commit(actors.agentA, seedA), agentB: commit(actors.agentB, seedB) },
  salts: { agentA: seedA.salt, agentB: seedB.salt },
};

// ---------------------------------------------------------------- round trip
log("\nObjection scope across sessions: a round trip");
const s8rc = await send("S8: openSession", host, () => as(host).openSession(config({ objectiveHash: id("objective v1: round trip") })));
const s8 = eventArg(s8rc, iface, "SessionOpened", "sessionId");
await send("S8: grant agentA PROPOSE", host, () => as(host).grantRoles(s8, actors.agentA.address, ROLE.PROPOSE));
await send("S8: grant reviewer REVIEW", host, () => as(host).grantRoles(s8, actors.reviewer.address, ROLE.REVIEW));
const x8 = await submit("S8: X seed", actors.agentA, s8, "S8 X", null, D.SEED, [], []);
const f8 = await stmt("S8: MATERIAL objection F on X", actors.reviewer, () => as(actors.reviewer).fileFeedback(s8, x8, SEV.MATERIAL, id("F: X reports unfinished steps as finished"), B32));
await closeIntakeOf("S8: closeIntake X", s8, x8);
const s9rc = await send("S9: agentA opens a session of its own", actors.agentA, () => as(actors.agentA).openSession(config({ objectiveHash: id("objective v1: elsewhere") })));
const s9 = eventArg(s9rc, iface, "SessionOpened", "sessionId");
const away9 = await submit("S9: import X", actors.agentA, s9, "S8 X", null, D.IMPORT, [P(s8, x8)], []);
const f9 = await stmt("S9: MATERIAL objection F2 on the import", actors.agentA, () => as(actors.agentA).fileFeedback(s9, away9, SEV.MATERIAL, id("F2: raised in S9"), B32));
const y8 = await submit("S8: import it back as Y (same content)", actors.agentA, s8, "S8 X", null, D.IMPORT, [P(s9, away9)], []);
await closeIntakeOf("S8: closeIntake Y", s8, y8);
if (!LOCAL) await nextBlock();
const rtBefore = await registry.reviewClosureCheck(y8);
const objBefore = await registry.objectionStatus(y8, f8);
const rv8 = await stmt("S8: review CLOSED (F on Y)", actors.reviewer, () => as(actors.reviewer).review(s8, y8, f8, REV.CLOSED, id("re-verified on Y"), B32));
record.sessions.S8 = { sessionId: s8.toString(), x: x8.toString(), objection: f8.toString(), y: y8.toString(), review: rv8.toString() };
record.sessions.S9 = { sessionId: s9.toString(), import: away9.toString(), objection: f9.toString() };

// ---------------------------------------------------------------- cell D reads
log("\nCell D (never took part) reads the records");
if (!LOCAL) { await nextBlock(); await nextBlock(); } // let every node behind the endpoint catch up
const ro = new ethers.Contract(registry.target, artifacts.abi, strangerProvider);
async function check(label, cid) {
  const [r, open] = await ro.reviewClosureCheck(cid);
  const out = { candidateId: cid.toString(), result: CHECK[Number(r)], openObjections: open.toString() };
  log(`  ${label.padEnd(44)} ${out.result} (open ${out.openObjections})`);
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
const ref = (p) => ({ sessionId: p.sessionId.toString(), candidateId: p.candidateId.toString(), contentHash: p.contentHash });
const KIND = ["NONE", "FACT", "OBJECTIVE", "FEEDBACK", "RESPONSE", "REVIEW", "SELECTION", "OUTCOME", "RELAY", "INTAKE", "CLOSURE"];
const brief = (st) => ({ kind: KIND[Number(st.kind)], code: Number(st.code), filer: st.filer, subject: st.subject, candidateId: st.candidateId.toString(), targetStatementId: st.targetStatementId.toString(), claimHash: st.claimHash, objectiveVersion: st.objectiveVersion.toString() });
const cand = async (cid) => { const c = await ro.candidateOf(cid); return { derivation: ["SEED", "REVISION", "RECOMBINATION", "IMPORT"][Number(c.derivation)], generation: c.generation.toString(), contentHash: c.contentHash, noteHash: c.noteHash, author: c.author }; };
record.checks.case4_C = { ...(await cand(c4)), parents: (await ro.parentsOf(c4)).map(ref) };
record.checks.case4_D = { ...(await cand(d4)), parents: (await ro.parentsOf(d4)).map(ref), influences: (await ro.influencesOf(d4)).map(String) };
record.checks.case4_D_influences = [];
for (const sid of await ro.influencesOf(d4)) record.checks.case4_D_influences.push({ statementId: sid.toString(), ...brief(await ro.statementOf(sid)) });
record.checks.case4_relay = brief(await ro.statementOf(relay4));
record.checks.case4_success = brief(await ro.statementOf(ok4));
record.checks.case4_pilot = [];
for (const sid of await ro.selectionsFor(s6, PURPOSE.pilot)) {
  const st = await ro.statementOf(sid);
  record.checks.case4_pilot.push({ selectionId: sid.toString(), candidateId: st.candidateId.toString(), status: ["", "SELECTED", "CONDITIONAL", "DEFERRED", "NOT_SELECTED", "WITHDRAWN"][Number(st.code)] });
}
record.checks.case4_material = {
  noteD_matches: record.checks.case4_D.noteHash === record.case4.hashes.noteD,
  dContent_matches: record.checks.case4_D.contentHash === record.case4.hashes.d,
  newParts: m4.noteD.parts.filter((x) => x.from === "new").map((x) => ({ what: x.what, origin: x.origin, promptedBy: x.promptedBy })),
};
log(`  case 4 D: ${record.checks.case4_D.derivation} of ${JSON.stringify(record.checks.case4_D.parents.map((x) => x.candidateId))}, generation ${record.checks.case4_D.generation}, influences ${JSON.stringify(record.checks.case4_D.influences)}`);
log(`  case 4 pilot selections: ${JSON.stringify(record.checks.case4_pilot)}; note matches material: ${record.checks.case4_material.noteD_matches}`);
const [c2At, c2Close] = await ro.intakeClosedAt(g1c2);
const c2Stmt = await ro.statementOf(c2Close);
record.checks.intake_S1_C2 = {
  minIntake: (await ro.sessionOf(s1)).config.minIntake.toString(),
  submittedAt: (await ro.candidateOf(g1c2)).submittedAt.toString(),
  closedAt: c2At.toString(),
  closeStatement: c2Close.toString(),
  closeKind: ["NONE", "FACT", "OBJECTIVE", "FEEDBACK", "RESPONSE", "REVIEW", "SELECTION", "OUTCOME", "RELAY", "INTAKE", "CLOSURE"][Number(c2Stmt.kind)],
  closeCode: Number(c2Stmt.code),
  closedBy: c2Stmt.filer,
  closeMatchesEvent: c2Close === closeC2,
};
const [descXY, detXY] = await ro.isDescendant(x8, y8);
const [rtAfter, rtAfterOpen] = await ro.reviewClosureCheck(y8);
const [xCheck, xOpen] = await ro.reviewClosureCheck(x8);
record.checks.roundTrip = {
  isDescendant_X_Y: [descXY, detXY],
  objectionOnY_beforeReview: OBJ[Number(objBefore)],
  objectionOnY: OBJ[Number(await ro.objectionStatus(y8, f8))],
  objectionFromS9OnY: OBJ[Number(await ro.objectionStatus(y8, f9))],
  objectionOnImportInS9: OBJ[Number(await ro.objectionStatus(away9, f8))],
  Y_beforeReview: { result: CHECK[Number(rtBefore[0])], openObjections: rtBefore[1].toString() },
  Y_afterReview: { result: CHECK[Number(rtAfter)], openObjections: rtAfterOpen.toString() },
  X: { result: CHECK[Number(xCheck)], openObjections: xOpen.toString() },
};
log(`  intake of S1 C2: min ${record.checks.intake_S1_C2.minIntake} s, open ${Number(c2At) - Number(record.checks.intake_S1_C2.submittedAt)} s, closed by statement ${c2Close} (INTAKE code ${record.checks.intake_S1_C2.closeCode})`);
log(`  round trip: Y ${record.checks.roundTrip.objectionOnY} for F, check before review ${JSON.stringify(record.checks.roundTrip.Y_beforeReview)}, after ${JSON.stringify(record.checks.roundTrip.Y_afterReview)}; X ${JSON.stringify(record.checks.roundTrip.X)}`);
record.checks.blind_round = (await ro.sessionOf(s7)).round.toString();
log(`  case 2 production selections: ${JSON.stringify(record.checks.case2_production)}`);
log(`  case 3 D parents: ${JSON.stringify(record.checks.case3_D_parents)}`);

// ---------------------------------------------------------------- summary
record.finishedAt = new Date().toISOString();
record.deployerBalanceAfter = ethers.formatEther(await provider.getBalance(deployer.address));
const blocks = txlog.map((t) => t.block);
record.blockRange = [Math.min(...blocks), Math.max(...blocks)];
record.transactionCount = txlog.length;
log(`${txlog.length} transactions, blocks ${record.blockRange[0]}-${record.blockRange[1]}`);
return { record, transactions: txlog };
}
