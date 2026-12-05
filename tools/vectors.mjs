// Generates assets/erc-9999/vectors/vectors.json from the compiled artifacts:
// ERC-165 interface ids, function selectors, event topics, error selectors,
// commitment vectors for the blind first round profile, and role/code tables.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const art = (p) => JSON.parse(readFileSync(join(root, "artifacts", p), "utf8"));

const iface = art("contracts/IAgentCoevolution.sol/IAgentCoevolution.json").abi;
const reg = art("contracts/AgentCoevolutionRegistry.sol/AgentCoevolutionRegistry.json").abi;

function interfaceId(abi) {
  const i = new ethers.Interface(abi);
  let id = 0n;
  i.forEachFunction((f) => { id ^= BigInt(f.selector); });
  return "0x" + id.toString(16).padStart(8, "0");
}
function selectors(abi) {
  const i = new ethers.Interface(abi);
  const out = {};
  i.forEachFunction((f) => { out[f.format("sighash")] = f.selector; });
  return out;
}
function topics(abi) {
  const i = new ethers.Interface(abi);
  const out = {};
  i.forEachEvent((e) => { out[e.format("sighash")] = e.topicHash; });
  return out;
}
function errors(abi) {
  const i = new ethers.Interface(abi);
  const out = {};
  i.forEachError((e) => { out[e.format("sighash")] = e.selector; });
  return out;
}

const erc165 = ["function supportsInterface(bytes4) view returns (bool)"];
const erc6372 = ["function clock() view returns (uint48)", "function CLOCK_MODE() view returns (string)"];

// commitment vectors: keccak256(abi.encode(sessionId, participant, contentHash, salt))
const coder = ethers.AbiCoder.defaultAbiCoder();
const commitment = (sessionId, participant, contentHash, salt) =>
  ethers.keccak256(coder.encode(["uint256", "address", "bytes32", "bytes32"], [sessionId, participant, contentHash, salt]));
const vA = {
  sessionId: 1,
  participant: "0x00000000000000000000000000000000000000A1",
  contentHash: ethers.id("A0 blind draft"),
  salt: ethers.id("saltA"),
};
const vB = {
  sessionId: 7,
  participant: "0x1111111111111111111111111111111111111111",
  contentHash: "0x" + "ab".repeat(32),
  salt: "0x" + "00".repeat(31) + "01",
};

const vectors = {
  version: "0.1.0",
  solidity: "0.8.28",
  interfaceIds: {
    IAgentCoevolution: interfaceId(iface),
    IERC165: interfaceId(erc165),
    IERC6372: interfaceId(erc6372),
  },
  selectors: selectors(iface),
  eventTopics: topics(iface),
  errorSelectors: errors(reg),
  roles: { HOST: 1, PROPOSE: 2, REVIEW: 4, SELECT: 8, INTAKE: 16, OBJECTIVE: 32, RELAY: 64, ALL: 127 },
  codes: {
    FEEDBACK: { MATERIAL: 1, MINOR: 2, SUGGESTION: 3 },
    RESPONSE: { ADOPTED: 1, PARTIAL: 2, REJECTED: 3, DEFERRED: 4 },
    REVIEW: { CLOSED: 1, OPEN: 2, UNDETERMINABLE: 3, CARRIED: 4 },
    SELECTION: { SELECTED: 1, CONDITIONAL: 2, DEFERRED: 3, NOT_SELECTED: 4, WITHDRAWN: 5 },
    OUTCOME: { SUCCESS: 1, FAILURE: 2, INCONCLUSIVE: 3 },
    INTAKE: { DIGEST: 1 },
    PROVENANCE: { SELF: 1, THIRD_PARTY: 2, RESTRICTED: 3, UNKNOWN: 4 },
  },
  enums: {
    Derivation: ["SEED", "REVISION", "RECOMBINATION", "IMPORT"],
    IntakeMode: ["NONE", "ONCHAIN", "DIGEST"],
    CarryMode: ["NONE", "EXPLICIT"],
    SessionState: ["OPEN", "CONVERGED", "NO_CONVERGENCE", "ABORTED"],
    Kind: ["NONE", "FACT", "OBJECTIVE", "FEEDBACK", "RESPONSE", "REVIEW", "SELECTION", "OUTCOME", "RELAY", "INTAKE", "CLOSURE"],
    Check: ["UNDETERMINABLE", "SATISFIED", "UNSATISFIED", "NOT_APPLICABLE"],
    ObjectionStatus: ["NOT_APPLICABLE", "OPEN", "CLOSED", "CARRIED", "UNDETERMINED"],
    CommitState: ["NONE", "COMMITTED", "REVEALED", "FORFEITED"],
  },
  commitments: [
    { ...vA, commitment: commitment(vA.sessionId, vA.participant, vA.contentHash, vA.salt) },
    { ...vB, commitment: commitment(vB.sessionId, vB.participant, vB.contentHash, vB.salt) },
  ],
  purposes: { pilot: ethers.id("pilot"), production: ethers.id("production") },
};

const out = join(root, "assets", "erc-9999", "vectors", "vectors.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(vectors, null, 2) + "\n");
console.log("interface id", vectors.interfaceIds.IAgentCoevolution);
console.log("written", out);
